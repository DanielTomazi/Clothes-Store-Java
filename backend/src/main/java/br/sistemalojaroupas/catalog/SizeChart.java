package br.sistemalojaroupas.catalog;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Grade de tamanhos. */
@Entity
@Getter
@NoArgsConstructor
public class SizeChart {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;

    @ElementCollection(fetch = FetchType.EAGER)
    @OrderColumn(name = "position")
    @Column(name = "size_label")
    private List<String> sizes = new ArrayList<>();

    public SizeChart(String name, List<String> sizes) {
        this.name = name;
        this.sizes = new ArrayList<>(sizes);
    }
}
