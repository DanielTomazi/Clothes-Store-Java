package br.sistemalojaroupas.settings;

import jakarta.persistence.*;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.Setter;

/** Configurações da loja. Existe uma única linha. */
@Entity
@Getter
@Setter
public class StoreSettings {

    public static final long ID = 1L;

    @Id
    private Long id = ID;

    @Column(nullable = false)
    private String storeName = "UniSales";

    @Column(precision = 12, scale = 2, nullable = false)
    private BigDecimal monthlyGoal = new BigDecimal("30000.00");
}
