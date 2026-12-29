import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Auth } from '../../../core/services/auth';
import { Cart } from '../../../core/services/cart';
import { errorMessage } from '../../../core/services/api';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-register',
  styleUrl: './register.css',
  templateUrl: './register.html',
})
export class Register {
  private readonly auth = inject(Auth);
  private readonly cart = inject(Cart);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly form = inject(FormBuilder).nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(12),
        Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/),
      ],
    ],
    confirm: ['', Validators.required],
  });
  readonly busy = signal(false);
  readonly submitted = signal(false);
  readonly error = signal('');
  async submit(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { email, password, firstName, lastName, confirm } = this.form.getRawValue();
    if (password !== confirm) {
      this.error.set('Les mots de passe ne correspondent pas.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.register({ email, password, firstName, lastName });
      await this.cart.mergeGuest();
      const retour = this.route.snapshot.queryParamMap.get('retour') ?? '/compte';
      await this.router.navigateByUrl(
        retour.startsWith('/') && !retour.startsWith('//') ? retour : '/compte',
      );
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
