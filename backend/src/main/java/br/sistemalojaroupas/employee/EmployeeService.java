package br.sistemalojaroupas.employee;

import static br.sistemalojaroupas.common.BusinessException.conflict;
import static br.sistemalojaroupas.common.BusinessException.notFound;

import br.sistemalojaroupas.auth.AccessService;
import br.sistemalojaroupas.auth.UserAccount;
import br.sistemalojaroupas.auth.UserAccountRepository;
import br.sistemalojaroupas.common.Cpf;
import br.sistemalojaroupas.common.Text;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class EmployeeService {

    private static final long NEW = -1L;

    private final EmployeeRepository employees;
    private final OfficeRepository offices;
    private final UserAccountRepository users;
    private final PasswordEncoder encoder;
    private final AccessService access;

    public record EmployeeForm(
            @NotBlank(message = "Informe o nome") @Size(max = 120) String name,
            @NotBlank(message = "Informe o CPF") @Cpf String cpf,
            @NotBlank(message = "Informe o e-mail") @Email(message = "E-mail inválido") String email,
            @NotBlank(message = "Informe o telefone") String phone,
            @NotNull(message = "Informe a data de nascimento") @Past(message = "Data inválida") LocalDate birthDate,
            @NotNull(message = "Informe a data de admissão")
            @PastOrPresent(message = "A admissão não pode ser no futuro") LocalDate admissionDate,
            @NotNull(message = "Informe o salário") @PositiveOrZero(message = "Salário inválido") BigDecimal salary,
            @NotNull(message = "Informe o endereço") @Valid Address address,
            @NotNull(message = "Selecione um cargo") Long officeId) {
    }

    public record OfficeForm(
            @NotBlank(message = "Informe o nome do cargo") @Size(max = 60) String name,
            @NotNull Set<Permission> permissions) {
    }

    @Transactional(readOnly = true)
    public List<Employee> list() {
        return employees.findAll(Sort.by("name"));
    }

    public Employee create(EmployeeForm form) {
        Employee employee = fill(new Employee(), form, NEW);
        employees.save(employee);
        // A senha inicial é o CPF, como no sistema original, mas a troca é obrigatória no primeiro acesso.
        users.save(UserAccount.forEmployee(employee, encoder.encode(employee.getCpf())));
        return employee;
    }

    public Employee update(Long id, EmployeeForm form) {
        Employee employee = find(id);
        access.requireCovers(employee.getOffice().getPermissions());
        fill(employee, form, id);
        users.findByEmployeeId(id).ifPresent(u -> u.setUsername(employee.getEmail()));
        return employee;
    }

    public void delete(Long id) {
        Employee employee = find(id);
        access.requireCovers(employee.getOffice().getPermissions());
        UserAccount account = users.findByEmployeeId(id).orElse(null);
        if (account != null) {
            if (account.getId().equals(access.current().getId())) {
                throw conflict("Você não pode remover o próprio cadastro.");
            }
            users.delete(account);
        }
        employees.delete(employee);
    }

    public void resetPassword(Long id) {
        Employee employee = find(id);
        access.requireCovers(employee.getOffice().getPermissions());
        UserAccount account = users.findByEmployeeId(id)
                .orElseThrow(() -> notFound("Este funcionário não tem login."));
        account.setPasswordHash(encoder.encode(employee.getCpf()));
        account.setMustChangePassword(true);
    }

    @Transactional(readOnly = true)
    public List<Office> listOffices() {
        return offices.findAll(Sort.by("name"));
    }

    public Office saveOffice(Long id, OfficeForm form) {
        access.requireCovers(form.permissions());
        Office office = id == null ? new Office() : findOffice(id);
        if (id != null) access.requireCovers(office.getPermissions());
        if (offices.existsByNameIgnoreCaseAndIdNot(form.name().trim(), id == null ? NEW : id)) {
            throw conflict("Já existe um cargo com este nome.");
        }
        office.setName(form.name().trim());
        office.setPermissions(form.permissions());
        return offices.save(office);
    }

    public void deleteOffice(Long id) {
        Office office = findOffice(id);
        if (employees.existsByOfficeId(id)) {
            throw conflict("Há funcionários neste cargo. Mova-os para outro cargo antes de excluir.");
        }
        offices.delete(office);
    }

    private Employee fill(Employee employee, EmployeeForm form, Long id) {
        String cpf = Text.digits(form.cpf());
        String email = form.email().trim().toLowerCase(Locale.ROOT);
        if (employees.existsByCpfAndIdNot(cpf, id)) {
            throw conflict("Já existe um funcionário com este CPF.");
        }
        if (employees.existsByEmailIgnoreCaseAndIdNot(email, id)) {
            throw conflict("Já existe um funcionário com este e-mail.");
        }
        Office office = findOffice(form.officeId());
        access.requireCovers(office.getPermissions());

        employee.setName(form.name().trim());
        employee.setCpf(cpf);
        employee.setEmail(email);
        employee.setPhone(Text.digits(form.phone()));
        employee.setBirthDate(form.birthDate());
        employee.setAdmissionDate(form.admissionDate());
        employee.setSalary(form.salary());
        employee.setAddress(form.address());
        employee.setOffice(office);
        return employee;
    }

    private Employee find(Long id) {
        return employees.findById(id).orElseThrow(() -> notFound("Funcionário não encontrado."));
    }

    private Office findOffice(Long id) {
        return offices.findById(id).orElseThrow(() -> notFound("Cargo não encontrado."));
    }
}
