package br.sistemalojaroupas.auth;

import br.sistemalojaroupas.employee.Employee;
import br.sistemalojaroupas.employee.Permission;
import jakarta.persistence.*;
import java.util.EnumSet;
import java.util.Set;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Login do sistema. Sem funcionário vinculado, é o administrador. */
@Entity
@Getter
@Setter
@NoArgsConstructor
public class UserAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String username;

    @Column(nullable = false)
    private String passwordHash;

    private boolean mustChangePassword;

    @OneToOne
    private Employee employee;

    public static UserAccount admin(String passwordHash) {
        UserAccount account = new UserAccount();
        account.username = "admin";
        account.passwordHash = passwordHash;
        return account;
    }

    public static UserAccount forEmployee(Employee employee, String passwordHash) {
        UserAccount account = new UserAccount();
        account.username = employee.getEmail();
        account.passwordHash = passwordHash;
        account.employee = employee;
        account.mustChangePassword = true;
        return account;
    }

    public String displayName() {
        return employee == null ? "Administrador" : employee.getName();
    }

    public Set<Permission> permissions() {
        return employee == null ? EnumSet.allOf(Permission.class) : employee.getOffice().getPermissions();
    }
}
