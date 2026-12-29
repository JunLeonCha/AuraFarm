import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../../core/services/api';
import { Auth } from '../../../core/services/auth';
import { Cart } from '../../../core/services/cart';
import { Address } from '../../../core/models/models';
import { checkoutAttemptKey } from '../../../core/models/checkout-attempt';

@Component({
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink],
  selector: 'app-checkout',
  styleUrl: './checkout.css',
  templateUrl: './checkout.html',
})
export class Checkout implements OnInit {
  private readonly api = inject(Api);
  private readonly auth = inject(Auth);
  readonly cart = inject(Cart);
  readonly addresses = signal<Address[]>([]);
  readonly showForm = signal(false);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly addressSubmitted = signal(false);
  addressId = '';
  readonly form = inject(FormBuilder).nonNullable.group({
    firstName: [this.auth.user()?.firstName ?? '', Validators.required],
    lastName: [this.auth.user()?.lastName ?? '', Validators.required],
    line1: ['', Validators.required],
    line2: [''],
    postalCode: ['', [Validators.required, Validators.pattern(/^\d{5}$/)]],
    city: ['', Validators.required],
    phone: [''],
  });
  ngOnInit(): void {
    void this.load();
  }
  async load(): Promise<void> {
    try {
      await this.cart.refresh();
      const addresses = await this.api.get<Address[]>('/me/addresses');
      this.addresses.set(addresses);
      this.addressId = (addresses.find((a) => a.isDefault) ?? addresses[0])?.id ?? '';
      this.showForm.set(!addresses.length);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
  async saveAddress(): Promise<void> {
    this.addressSubmitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const address = await this.api.post<Address>('/me/addresses', {
        ...this.form.getRawValue(),
        countryCode: 'FR',
        isDefault: !this.addresses().length,
      });
      this.addresses.update((items) => [...items, address]);
      this.addressId = address.id;
      this.showForm.set(false);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
  async pay(): Promise<void> {
    if (!this.addressId || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const key = checkoutAttemptKey(
        sessionStorage,
        this.auth.user()!.id,
        this.addressId,
        this.cart.items(),
      );
      const session = await this.api.post<{ orderId: string; url: string }>('/checkout/sessions', {
        addressId: this.addressId,
        idempotencyKey: key,
      });
      const url = new URL(session.url);
      if (url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com')
        throw new Error('Le lien de paiement reçu n’est pas valide.');
      window.location.assign(url.href);
    } catch (error) {
      this.error.set(errorMessage(error));
      this.busy.set(false);
    }
  }
}
