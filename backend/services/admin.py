from django.contrib import admin

from .models import Service, ServiceMaterial


class ServiceMaterialInline(admin.TabularInline):
    model = ServiceMaterial
    extra = 1


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ["name", "selling_price_usd", "selling_price_syp"]
    search_fields = ["name"]
    inlines = [ServiceMaterialInline]
