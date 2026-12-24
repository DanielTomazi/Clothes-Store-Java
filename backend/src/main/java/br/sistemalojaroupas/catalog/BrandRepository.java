package br.sistemalojaroupas.catalog;

import org.springframework.data.jpa.repository.JpaRepository;

public interface BrandRepository extends JpaRepository<Brand, Long> {
    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);
}
