package br.sistemalojaroupas.product;

import br.sistemalojaroupas.catalog.Brand;
import br.sistemalojaroupas.catalog.Category;
import br.sistemalojaroupas.catalog.Color;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/** O custo só é preenchido para quem gerencia produtos ou vê os indicadores. */
public record ProductView(Long id, String description, Category category, Brand brand, Color color, String size,
                          BigDecimal costPrice, BigDecimal salePrice, int quantity, int minQuantity,
                          boolean lowStock, LocalDateTime createdAt) {

    public static ProductView of(Product p, boolean showCost) {
        return new ProductView(p.getId(), p.getDescription(), p.getCategory(), p.getBrand(), p.getColor(),
                p.getSize(), showCost ? p.getCostPrice() : null, p.getSalePrice(), p.getQuantity(),
                p.getMinQuantity(), p.isLowStock(), p.getCreatedAt());
    }
}
