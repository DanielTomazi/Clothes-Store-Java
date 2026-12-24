package br.sistemalojaroupas.settings;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StoreSettingsRepository extends JpaRepository<StoreSettings, Long> {

    default StoreSettings current() {
        return findById(StoreSettings.ID).orElseGet(StoreSettings::new);
    }
}
