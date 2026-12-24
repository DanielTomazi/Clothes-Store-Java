package br.sistemalojaroupas.dashboard;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
class DashboardController {

    private final DashboardService service;

    @GetMapping("/api/dashboard")
    @PreAuthorize("@access.can('DASHBOARD')")
    DashboardService.Dashboard get(@RequestParam(defaultValue = "30") int days) {
        return service.build(Math.clamp(days, 7, 365));
    }
}
