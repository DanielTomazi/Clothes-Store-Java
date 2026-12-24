package br.sistemalojaroupas.employee;

import br.sistemalojaroupas.employee.EmployeeService.EmployeeForm;
import br.sistemalojaroupas.employee.EmployeeService.OfficeForm;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@PreAuthorize("@access.can('EMPLOYEE')")
class EmployeeController {

    private final EmployeeService service;

    @GetMapping("/employees")
    List<Employee> list() {
        return service.list();
    }

    @PostMapping("/employees")
    @ResponseStatus(HttpStatus.CREATED)
    Employee create(@Valid @RequestBody EmployeeForm form) {
        return service.create(form);
    }

    @PutMapping("/employees/{id}")
    Employee update(@PathVariable Long id, @Valid @RequestBody EmployeeForm form) {
        return service.update(id, form);
    }

    @DeleteMapping("/employees/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable Long id) {
        service.delete(id);
    }

    @PostMapping("/employees/{id}/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resetPassword(@PathVariable Long id) {
        service.resetPassword(id);
    }

    @GetMapping("/offices")
    List<Office> offices() {
        return service.listOffices();
    }

    @PostMapping("/offices")
    @ResponseStatus(HttpStatus.CREATED)
    Office createOffice(@Valid @RequestBody OfficeForm form) {
        return service.saveOffice(null, form);
    }

    @PutMapping("/offices/{id}")
    Office updateOffice(@PathVariable Long id, @Valid @RequestBody OfficeForm form) {
        return service.saveOffice(id, form);
    }

    @DeleteMapping("/offices/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteOffice(@PathVariable Long id) {
        service.deleteOffice(id);
    }
}
