package br.sistemalojaroupas.employee;

import jakarta.persistence.*;
import java.util.EnumSet;
import java.util.Set;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Cargo. As permissões do funcionário são sempre lidas daqui. */
@Entity
@Getter
@Setter
@NoArgsConstructor
public class Office {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;

    @ElementCollection(fetch = FetchType.EAGER)
    @Enumerated(EnumType.STRING)
    @Column(name = "permission")
    private Set<Permission> permissions = EnumSet.noneOf(Permission.class);

    public Office(String name, Set<Permission> permissions) {
        this.name = name;
        this.permissions = permissions;
    }
}
