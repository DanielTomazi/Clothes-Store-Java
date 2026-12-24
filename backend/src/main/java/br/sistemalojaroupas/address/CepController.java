package br.sistemalojaroupas.address;

import br.sistemalojaroupas.common.BusinessException;
import br.sistemalojaroupas.common.Text;
import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Consulta de endereço pelo CEP, usando a BrasilAPI. */
@RestController
class CepController {

    private final RestClient client;

    CepController() {
        var factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build());
        factory.setReadTimeout(Duration.ofSeconds(6));
        client = RestClient.builder().requestFactory(factory).baseUrl("https://brasilapi.com.br/api/cep/v1").build();
    }

    record CepAddress(String cep, String state, String city, String neighborhood, String street) {}

    @GetMapping("/api/cep/{cep}")
    CepAddress find(@PathVariable String cep) {
        String digits = Text.digits(cep);
        if (digits.length() != 8) throw BusinessException.invalid("O CEP tem 8 números.");
        try {
            return client.get().uri("/{cep}", digits).retrieve().body(CepAddress.class);
        } catch (HttpClientErrorException e) {
            throw BusinessException.notFound("CEP não encontrado.");
        } catch (RestClientException e) {
            throw new BusinessException(HttpStatus.BAD_GATEWAY,
                    "A consulta de CEP está fora do ar. Preencha o endereço manualmente.");
        }
    }
}
