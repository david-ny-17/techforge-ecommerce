"""API del panel para gestionar promociones (ofertas). Todo exige un administrador."""
from django.db.models import Count, Q
from django.utils import timezone
from django_filters import rest_framework as filters
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .admin_api import AdminPagination
from .models import Category, Product, Promotion
from .permissions import IsStoreAdmin

MAX_PRODUCTS_PER_PROMOTION = 300

PROMOTION_STATUSES = ("active", "scheduled", "expired", "paused")


def promotion_status_filters(now):
    """Condición de cada estado (la misma regla que el estado del admin de Django)."""
    return {
        "paused": Q(is_active=False),
        "scheduled": Q(is_active=True, starts_at__gt=now),
        "expired": Q(is_active=True, ends_at__lt=now),
        "active": Q(is_active=True, starts_at__lte=now, ends_at__gte=now),
    }


def promotion_status(promotion, now):
    if not promotion.is_active:
        return "paused"
    if now < promotion.starts_at:
        return "scheduled"
    if now > promotion.ends_at:
        return "expired"
    return "active"


class PromotionProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = ("id", "name", "slug")
        read_only_fields = fields


class PromotionCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ("id", "name", "slug")
        read_only_fields = fields


class AdminPromotionSerializer(serializers.ModelSerializer):
    status = serializers.SerializerMethodField()
    # Para mostrar: productos y categorías con su nombre
    products = PromotionProductSerializer(many=True, read_only=True)
    categories = PromotionCategorySerializer(many=True, read_only=True)
    # Para guardar: solo los ids
    product_ids = serializers.PrimaryKeyRelatedField(
        source="products",
        many=True,
        queryset=Product.objects.all(),
        write_only=True,
        required=False,
    )
    category_ids = serializers.PrimaryKeyRelatedField(
        source="categories",
        many=True,
        queryset=Category.objects.all(),
        write_only=True,
        required=False,
    )

    class Meta:
        model = Promotion
        fields = (
            "id",
            "name",
            "description",
            "discount_percent",
            "starts_at",
            "ends_at",
            "is_active",
            "status",
            "products",
            "categories",
            "product_ids",
            "category_ids",
            "created_at",
        )
        read_only_fields = ("id", "created_at")
        extra_kwargs = {"name": {"min_length": 2}}

    def get_status(self, obj):
        return promotion_status(obj, timezone.now())

    def validate_product_ids(self, value):
        if len(value) > MAX_PRODUCTS_PER_PROMOTION:
            raise serializers.ValidationError(
                f"Máximo {MAX_PRODUCTS_PER_PROMOTION} productos sueltos por promoción. "
                "Para muchos productos, elige categorías enteras."
            )
        return value

    def validate(self, attrs):
        # En una edición parcial (por ejemplo, solo pausar) se usan los valores actuales
        starts_at = attrs.get("starts_at", getattr(self.instance, "starts_at", None))
        ends_at = attrs.get("ends_at", getattr(self.instance, "ends_at", None))
        if starts_at and ends_at and ends_at <= starts_at:
            raise serializers.ValidationError(
                {"ends_at": "La fecha de fin debe ser posterior a la de inicio."}
            )
        return attrs


class AdminPromotionFilter(filters.FilterSet):
    status = filters.ChoiceFilter(
        choices=[(name, name) for name in PROMOTION_STATUSES],
        method="filter_status",
    )

    class Meta:
        model = Promotion
        fields = []

    def filter_status(self, queryset, name, value):
        return queryset.filter(promotion_status_filters(timezone.now())[value])


class AdminPromotionViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStoreAdmin]
    serializer_class = AdminPromotionSerializer
    pagination_class = AdminPagination
    filterset_class = AdminPromotionFilter
    search_fields = ["name", "description"]
    ordering_fields = ["name", "discount_percent", "starts_at", "ends_at", "created_at"]
    ordering = ["-starts_at", "-id"]

    def get_queryset(self):
        return Promotion.objects.prefetch_related("products", "categories")

    # Después de guardar, la respuesta se arma con la misma consulta que el listado
    def perform_create(self, serializer):
        instance = serializer.save()
        serializer.instance = self.get_queryset().get(pk=instance.pk)

    def perform_update(self, serializer):
        instance = serializer.save()
        serializer.instance = self.get_queryset().get(pk=instance.pk)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        """Cuántas promociones hay en cada estado (para las tarjetas de resumen)."""
        conditions = promotion_status_filters(timezone.now())
        counts = Promotion.objects.aggregate(
            total=Count("id"),
            **{name: Count("id", filter=cond) for name, cond in conditions.items()},
        )
        return Response(counts)