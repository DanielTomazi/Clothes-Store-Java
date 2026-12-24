package br.sistemalojaroupas.config;

import br.sistemalojaroupas.auth.UserAccount;
import br.sistemalojaroupas.auth.UserAccountRepository;
import br.sistemalojaroupas.catalog.SizeChart;
import br.sistemalojaroupas.catalog.SizeChartRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Prepara um banco vazio: administrador, grades de tamanho e, se configurado, a loja de demonstração. */
@Slf4j
@Component
@RequiredArgsConstructor
class DataSeeder implements ApplicationRunner {

    private final UserAccountRepository users;
    private final SizeChartRepository sizeCharts;
    private final PasswordEncoder encoder;
    private final DemoData demo;

    @Value("${app.admin-password}")
    private String adminPassword;

    @Value("${app.demo-data}")
    private boolean demoData;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (users.count() > 0) return;

        users.save(UserAccount.admin(encoder.encode(adminPassword)));
        sizeCharts.saveAll(List.of(
                new SizeChart("Letras", List.of("PP", "P", "M", "G", "GG", "XG", "XGG", "EG", "EGG")),
                new SizeChart("Numérica", List.of("34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54")),
                new SizeChart("Calçados", List.of("33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44")),
                new SizeChart("Tamanho único", List.of("U"))));
        if (demoData) {
            demo.load();
            log.info("Loja de demonstração criada. Entre com o usuário admin.");
        }
    }
}
