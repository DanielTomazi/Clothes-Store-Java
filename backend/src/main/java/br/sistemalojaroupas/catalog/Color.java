package br.sistemalojaroupas.catalog;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class Color {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;

    /** Formato #rrggbb. */
    @Column(nullable = false, length = 7)
    private String hex;

    public Color(String name, String hex) {
        this.name = name;
        this.hex = hex;
    }
}
