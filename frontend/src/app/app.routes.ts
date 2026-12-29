import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';
import { adminGuard } from './core/guards/admin-guard';
import { homeProductsResolver } from './features/home/home-products-resolver';

export const routes: Routes = [
  {
    path: '',
    title: 'AuraFarm — L’éclat se cultive',
    resolve: { collection: homeProductsResolver },
    loadComponent: () => import('./features/home/home/home').then((m) => m.Home),
  },
  {
    path: 'catalogue',
    title: 'La collection — AuraFarm',
    loadComponent: () => import('./features/catalog/catalog/catalog').then((m) => m.Catalog),
  },
  {
    path: 'bijoux/:slug',
    title: 'Votre bijou — AuraFarm',
    loadComponent: () => import('./features/catalog/product/product').then((m) => m.Product),
  },
  {
    path: 'panier',
    title: 'Mon panier — AuraFarm',
    loadComponent: () => import('./features/cart/cart/cart').then((m) => m.Cart),
  },
  {
    path: 'connexion',
    title: 'Connexion — AuraFarm',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'inscription',
    title: 'Créer mon compte — AuraFarm',
    loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
  },
  {
    path: 'commande',
    title: 'Votre commande — AuraFarm',
    canActivate: [authGuard],
    loadComponent: () => import('./features/checkout/checkout/checkout').then((m) => m.Checkout),
  },
  {
    path: 'paiement/succes',
    title: 'Votre paiement — AuraFarm',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/checkout/payment-result/payment-result').then((m) => m.PaymentResult),
  },
  {
    path: 'paiement/annulation',
    title: 'Paiement interrompu — AuraFarm',
    loadComponent: () =>
      import('./features/checkout/payment-result/payment-result').then((m) => m.PaymentResult),
  },
  {
    path: 'compte',
    title: 'Mon compte — AuraFarm',
    canActivate: [authGuard],
    loadComponent: () => import('./features/account/account/account').then((m) => m.Account),
  },
  {
    path: 'compte/commandes/:id',
    title: 'Ma commande — AuraFarm',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/account/order-detail/order-detail').then((m) => m.OrderDetail),
  },
  {
    path: 'admin',
    title: 'L’atelier AuraFarm — Administration',
    canActivate: [adminGuard],
    loadComponent: () => import('./features/admin/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'admin/produits',
    title: 'Produits & stocks — AuraFarm',
    canActivate: [adminGuard],
    loadComponent: () => import('./features/admin/products/products').then((m) => m.Products),
  },
  {
    path: 'admin/commandes',
    title: 'Commandes — AuraFarm',
    canActivate: [adminGuard],
    loadComponent: () => import('./features/admin/orders/orders').then((m) => m.Orders),
  },
  {
    path: 'admin/commandes/:id',
    title: 'Détail commande — AuraFarm',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/account/order-detail/order-detail').then((m) => m.OrderDetail),
  },
  {
    path: 'informations',
    title: 'La maison AuraFarm — Informations',
    loadComponent: () => import('./features/not-found/not-found/not-found').then((m) => m.NotFound),
  },
  {
    path: '**',
    title: 'Page introuvable — AuraFarm',
    loadComponent: () => import('./features/not-found/not-found/not-found').then((m) => m.NotFound),
  },
];
