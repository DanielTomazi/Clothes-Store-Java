import { Routes } from '@angular/router';
import { allows, signedIn, signedOut } from './core/session';

export const routes: Routes = [
  {
    path: 'entrar',
    title: 'Entrar | UniSales',
    canActivate: [signedOut],
    loadComponent: () => import('./pages/login').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./shell/shell').then((m) => m.Shell),
    children: [
      {
        path: 'painel',
        title: 'Painel | UniSales',
        canActivate: [allows('DASHBOARD')],
        loadComponent: () => import('./pages/dashboard').then((m) => m.DashboardPage),
      },
      {
        path: 'vender',
        title: 'Vender | UniSales',
        canActivate: [allows('SALE')],
        loadComponent: () => import('./pages/checkout').then((m) => m.CheckoutPage),
      },
      {
        path: 'vendas',
        title: 'Vendas | UniSales',
        canActivate: [allows('SALE')],
        loadComponent: () => import('./pages/sales').then((m) => m.SalesPage),
      },
      {
        path: 'produtos',
        title: 'Produtos | UniSales',
        loadComponent: () => import('./pages/products').then((m) => m.ProductsPage),
      },
      {
        path: 'cupons',
        title: 'Cupons | UniSales',
        canActivate: [allows('PRODUCT')],
        loadComponent: () => import('./pages/coupons').then((m) => m.CouponsPage),
      },
      {
        path: 'clientes',
        title: 'Clientes | UniSales',
        canActivate: [allows('CUSTOMER')],
        loadComponent: () => import('./pages/customers').then((m) => m.CustomersPage),
      },
      {
        path: 'equipe',
        title: 'Equipe | UniSales',
        canActivate: [allows('EMPLOYEE')],
        loadComponent: () => import('./pages/team').then((m) => m.TeamPage),
      },
      {
        path: 'ajustes',
        title: 'Ajustes | UniSales',
        loadComponent: () => import('./pages/settings').then((m) => m.SettingsPage),
      },
      { path: '**', redirectTo: 'painel' },
    ],
  },
];
