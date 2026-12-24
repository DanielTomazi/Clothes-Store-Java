package br.sistemalojaroupas.sale;

import br.sistemalojaroupas.catalog.Garment;
import br.sistemalojaroupas.product.Product;
import jakarta.persistence.*;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Item vendido. Copia os dados do produto para que mudanças de preço não alterem vendas passadas. */
@Entity
@Getter
@NoArgsConstructor
public class SaleItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long productId;

    private String description;
    private String categoryName;

    @Enumerated(EnumType.STRING)
    private Garment garment;

    private String brandName;
    private String colorName;
    private String colorHex;

    @Column(name = "size_label")
    private String size;

    @Column(precision = 12, scale = 2, nullable = false)
    private BigDecimal unitPrice;

    @Column(precision = 12, scale = 2, nullable = false)
    private BigDecimal unitCost;

    private int quantity;

    public SaleItem(Product p, int quantity) {
        this.productId = p.getId();
        this.description = p.getDescription();
        this.categoryName = p.getCategory().getName();
        this.garment = p.getCategory().getGarment();
        this.brandName = p.getBrand().getName();
        this.colorName = p.getColor().getName();
        this.colorHex = p.getColor().getHex();
        this.size = p.getSize();
        this.unitPrice = p.getSalePrice();
        this.unitCost = p.getCostPrice();
        this.quantity = quantity;
    }

    public BigDecimal subtotal() {
        return unitPrice.multiply(BigDecimal.valueOf(quantity));
    }

    public BigDecimal cost() {
        return unitCost.multiply(BigDecimal.valueOf(quantity));
    }
}
