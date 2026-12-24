package br.sistemalojaroupas.catalog;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ColorRepository extends JpaRepository<Color, Long> {
    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);
}
