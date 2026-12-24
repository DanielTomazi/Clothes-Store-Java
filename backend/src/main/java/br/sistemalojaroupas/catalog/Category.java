package br.sistemalojaroupas.catalog;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class Category {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Garment garment;

    @ManyToOne(optional = false)
    private SizeChart sizeChart;

    public Category(String name, Garment garment, SizeChart sizeChart) {
        this.name = name;
        this.garment = garment;
        this.sizeChart = sizeChart;
    }
}
