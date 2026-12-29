import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../../core/services/api';
import { Auth } from '../../../core/services/auth';
import { Cart } from '../../../core/services/cart';
import { Address, Order, statusLabel } from '../../../core/models/models';

@Component({
  imports: [CommonModule, RouterLink, ReactiveFormsModule],
  selector: 'app-account',
  styleUrl: './account.css',
  templateUrl: './account.html',
})
export class Account implements OnInit {
  readonly auth = inject(Auth);
  private readonly cart = inject(Cart);
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly orders = signal<Order[]>([]);
  readonly addresses = signal<Address[]>([]);
  readonly tab = signal('commandes');
  readonly loading = signal(true);
  readonly error = signal('');
  readonly message = signal('');
  readonly busy = signal(false);
  readonly submitted = signal(false);
  readonly statusLabel = statusLabel;
  editingId = '';
  readonly form = inject(FormBuilder).nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    line1: ['', Validators.required],
    line2: [''],
    postalCode: ['', [Validators.required, Validators.pattern(/^\d{5}$/)]],
    city: ['', Validators.required],
    phone: [''],
    isDefault: [false],
  });
  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) =>
      this.tab.set(params.get('onglet') ?? 'commandes'),
    );
    void this.load();
  }
  async load(): Promise<void> {
    try {
      const [orders, addresses] = await Promise.all([
        this.api.get<Order[]>('/orders'),
        this.api.get<Address[]>('/me/addresses'),
      ]);
      this.orders.set(orders);
      this.addresses.set(addresses);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
  edit(address: Address): void {
    this.editingId = address.id;
    this.form.patchValue({
      ...address,
      line2: address.line2 ?? '',
      phone: address.phone ?? '',
      isDefault: !!address.isDefault,
    });
    this.message.set('');
  }
  cancelEdit(): void {
    this.editingId = '';
    this.form.reset();
    this.submitted.set(false);
  }
  async saveAddress(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const body = { ...this.form.getRawValue(), countryCode: 'FR' };
      if (this.editingId) await this.api.patch('/me/addresses/' + this.editingId, body);
      else await this.api.post('/me/addresses', body);
      await this.load();
      this.cancelEdit();
      this.message.set('Votre adresse a été enregistrée.');
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
  async logout(): Promise<void> {
    try {
      await this.auth.logout();
      this.cart.reset();
      await this.router.navigate(['/']);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}
