package br.sistemalojaroupas.employee;

import org.springframework.data.jpa.repository.JpaRepository;

public interface OfficeRepository extends JpaRepository<Office, Long> {
    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);
}
