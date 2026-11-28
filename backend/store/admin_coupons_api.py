"""API del panel para gestionar cupones. Todo exige un administrador."""
import re
from decimal import Decimal

from django.db.models import Count, DecimalField, F, Q, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone
from django_filters import rest_framework as filters
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .admin_api import AdminPagination
from .coupons import count_paid_uses, normalize_code
from .models import Coupon, Order
from .permissions import IsStoreAdmin

MONEY = DecimalField(max_digits=14, decimal_places=2)
CODE_PATTERN = re.compile(r"[A-Z0-9_-]+")
COUPON_STATUSES = ("active", "scheduled", "expired", "exhausted", "paused")


def coupon_queryset():
    """Cupones con sus usos y lo descontado, contando solo pedidos PAGADOS."""
    paid = Q(orders__status=Order.Status.PAID)
    return Coupon.objects.annotate(
        used_count=Count("orders", filter=paid),
        discount_given=Coalesce(
            Sum("orders__discount_amount", filter=paid), Decimal("0"), output_field=MONEY
        ),
    )


def coupon_status_filters(now):
    """Condición de cada estado (la misma regla que el estado del admin de Django)."""
    not_scheduled = Q(starts_at__isnull=True) | Q(starts_at__lte=now)
    not_expired = Q(expires_at__isnull=True) | Q(expires_at__gte=now)
    running = Q(is_active=True) & not_scheduled & not_expired
    return {
        "paused": Q(is_active=False),
        "scheduled": Q(is_active=True, starts_at__gt=now),
        "expired": Q(is_active=True, expires_at__lt=now),
        "exhausted": running & Q(max_uses__isnull=False, used_count__gte=F("max_uses")),
        "active": running & (Q(max_uses__isnull=True) | Q(used_count__lt=F("max_uses"))),
    }


def coupon_status(coupon, used, now):
    if not coupon.is_active:
        return "paused"
    if coupon.starts_at and now < coupon.starts_at:
        return "scheduled"
    if coupon.expires_at and now > coupon.expires_at:
        return "expired"
    if coupon.max_uses is not None and used >= coupon.max_uses:
        return "exhausted"
    return "active"


class AdminCouponSerializer(serializers.ModelSerializer):
    # Se declara aparte para normalizarlo (mayúsculas) ANTES de comprobar que sea único
    code = serializers.CharField(min_length=3, max_length=30)
    discount_label = serializers.CharField(read_only=True)
    status = serializers.SerializerMethodField()
    used_count = serializers.SerializerMethodField()
    discount_given = serializers.SerializerMethodField()

    class Meta:
        model = Coupon
        fields = (
            "id",
            "code",
            "description",
            "discount_type",
            "value",
            "discount_label",
            "min_purchase",
            "starts_at",
            "expires_at",
            "max_uses",
            "max_uses_per_user",
            "is_active",
            "status",
            "used_count",
            "discount_given",
            "created_at",
        )
        read_only_fields = ("id", "created_at")
        extra_kwargs = {
            "value": {"min_value": Decimal("0.01")},
            "min_purchase": {"min_value": Decimal("0")},
            "max_uses": {"min_value": 1},
            "max_uses_per_user": {"min_value": 1},
        }

    def _used(self, obj):
        used = getattr(obj, "used_count", None)
        return used if used is not None else count_paid_uses(obj)

    def get_status(self, obj):
        return coupon_status(obj, self._used(obj), timezone.now())

    def get_used_count(self, obj):
        return self._used(obj)

    def get_discount_given(self, obj):
        given = getattr(obj, "discount_given", None) or Decimal("0")
        return f"{given:.2f}"

    def validate_code(self, value):
        code = normalize_code(value)
        if not CODE_PATTERN.fullmatch(code):
            raise serializers.ValidationError(
                "Usa solo letras, números, guion o guion bajo (sin espacios ni tildes)."
            )
        others = Coupon.objects.filter(code=code)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("Ya existe un cupón con ese código.")
        return code

    def validate(self, attrs):
        # En una edición parcial (por ejemplo, solo pausar) se usan los valores actuales
        current = self.instance
        discount_type = attrs.get(
            "discount_type", getattr(current, "discount_type", Coupon.DiscountType.PERCENT)
        )
        value = attrs.get("value", getattr(current, "value", None))
        if (
            discount_type == Coupon.DiscountType.PERCENT
            and value is not None
            and value > 90
        ):
            raise serializers.ValidationError(
                {"value": "Un porcentaje no puede superar el 90 %."}
            )

        starts_at = attrs.get("starts_at", getattr(current, "starts_at", None))
        expires_at = attrs.get("expires_at", getattr(current, "expires_at", None))
        if starts_at and expires_at and expires_at <= starts_at:
            raise serializers.ValidationError(
                {"expires_at": "El vencimiento debe ser posterior al inicio."}
            )
        return attrs


class AdminCouponFilter(filters.FilterSet):
    status = filters.ChoiceFilter(
        choices=[(name, name) for name in COUPON_STATUSES],
        method="filter_status",
    )

    class Meta:
        model = Coupon
        fields = ["discount_type"]

    def filter_status(self, queryset, name, value):
        return queryset.filter(coupon_status_filters(timezone.now())[value])


class AdminCouponViewSet(viewsets.ModelViewSet):
    # Borrar un cupón no pierde historial: los pedidos guardan su código y su descuento.
    permission_classes = [IsStoreAdmin]
    serializer_class = AdminCouponSerializer
    pagination_class = AdminPagination
    filterset_class = AdminCouponFilter
    search_fields = ["code", "description"]
    ordering_fields = [
        "code",
        "value",
        "expires_at",
        "created_at",
        "used_count",
        "discount_given",
    ]
    ordering = ["-created_at", "-id"]

    def get_queryset(self):
        return coupon_queryset()

    # Después de guardar, la respuesta se arma con la misma consulta que el listado
    def perform_create(self, serializer):
        instance = serializer.save()
        serializer.instance = self.get_queryset().get(pk=instance.pk)

    def perform_update(self, serializer):
        instance = serializer.save()
        serializer.instance = self.get_queryset().get(pk=instance.pk)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        """Cupones por estado y lo canjeado en total (para las tarjetas de resumen)."""
        base = coupon_queryset()
        counts = {"total": Coupon.objects.count()}
        for name, condition in coupon_status_filters(timezone.now()).items():
            counts[name] = base.filter(condition).count()

        redeemed = (
            Order.objects.filter(status=Order.Status.PAID)
            .exclude(coupon_code="")
            .aggregate(
                uses=Count("id"),
                given=Coalesce(Sum("discount_amount"), Decimal("0"), output_field=MONEY),
            )
        )
        counts["uses"] = redeemed["uses"]
        counts["discount_given"] = f"{redeemed['given']:.2f}"
        return Response(counts)