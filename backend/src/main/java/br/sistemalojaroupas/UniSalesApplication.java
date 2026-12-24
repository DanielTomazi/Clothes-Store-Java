package br.sistemalojaroupas;

import java.util.TimeZone;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;
import org.springframework.scheduling.annotation.EnableScheduling;

@EnableScheduling
// O login usa a tabela de funcionários, então o usuário padrão do Spring fica desligado.
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class UniSalesApplication {

    public static void main(String[] args) {
        // Datas de venda e relatórios seguem o horário da loja, não o do servidor.
        TimeZone.setDefault(TimeZone.getTimeZone("America/Sao_Paulo"));
        SpringApplication.run(UniSalesApplication.class, args);
    }
}
