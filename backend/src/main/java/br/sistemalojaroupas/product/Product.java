package br.sistemalojaroupas.product;

import br.sistemalojaroupas.catalog.Brand;
import br.sistemalojaroupas.catalog.Category;
import br.sistemalojaroupas.catalog.Color;
import br.sistemalojaroupas.common.Text;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String description;

    /** Descrição sem acento e em minúsculas, usada só na busca. */
    @Setter(lombok.AccessLevel.NONE)
    private String searchText;

    @ManyToOne(optional = false)
    private Category category;

    @ManyToOne(optional = false)
    private Brand brand;

    @ManyToOne(optional = false)
    private Color color;

    @Column(name = "size_label", nullable = false)
    private String size;

    @Column(precision = 12, scale = 2, nullable = false)
    private BigDecimal costPrice;

    @Column(precision = 12, scale = 2, nullable = false)
    private BigDecimal salePrice;

    @Setter(lombok.AccessLevel.NONE)
    private int quantity;

    /** Abaixo ou igual a este valor o produto entra no alerta de estoque baixo. */
    private int minQuantity;

    /** Produtos excluídos ficam inativos para preservar o histórico. */
    private boolean active = true;

    private LocalDateTime createdAt = LocalDateTime.now();

    void changeQuantity(int delta) {
        quantity += delta;
    }

    public boolean isLowStock() {
        return quantity <= minQuantity;
    }

    @PrePersist
    @PreUpdate
    void updateSearchText() {
        searchText = Text.normalize(description);
    }
}
