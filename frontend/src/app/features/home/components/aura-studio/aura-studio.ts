import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Product, Variant, availableStock } from '../../../../core/models/models';
import { Cart } from '../../../../core/services/cart';
import { errorMessage } from '../../../../core/services/api';

type Scene = 'sable' | 'sauge' | 'papier';

@Component({
  selector: 'app-aura-studio',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './aura-studio.html',
  styleUrl: './aura-studio.css',
})
export class AuraStudio {
  private readonly cart = inject(Cart);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly selectedProductId = signal<string | null>(null);
  private readonly selectedVariantId = signal<string | null>(null);
  private reducedMotion = true;
  private motionEpoch = 0;
  private transitionFrame: number | undefined;
  private animations: { revert(): unknown }[] = [];
  private detachPreference?: () => void;
  private drag?: { pointerId: number; startX: number; startAngle: number };

  readonly products = input<Product[]>([]);
  readonly pieces = computed(() =>
    this.products()
      .filter((product) => product.isActive !== false)
      .slice(0, 8),
  );
  readonly productIndex = computed(() =>
    Math.max(
      0,
      this.pieces().findIndex((product) => product.id === this.selectedProductId()),
    ),
  );
  readonly product = computed<Product | undefined>(() => this.pieces()[this.productIndex()]);
  readonly variants = computed(
    () => this.product()?.variants.filter((variant) => variant.isActive) ?? [],
  );
  readonly variant = computed<Variant | undefined>(
    () =>
      this.variants().find((variant) => variant.id === this.selectedVariantId()) ??
      this.variants().find((variant) => availableStock(variant) > 0) ??
      this.variants()[0],
  );
  readonly stock = computed(() => {
    const variant = this.variant();
    return variant ? availableStock(variant) : 0;
  });
  readonly priceCents = computed(
    () => this.variant()?.priceCents ?? this.product()?.priceCents ?? 0,
  );
  readonly description = computed(() => {
    const full = this.product()?.description.trim() ?? '';
    const sentence = full.match(/^.*?[.!?](?:\s|$)/u)?.[0].trim() ?? full;
    return sentence.length > 220 ? sentence.slice(0, 217).trimEnd() + '…' : sentence;
  });
  readonly scene = signal<Scene>('sable');
  readonly angle = signal(0);
  readonly dragging = signal(false);
  readonly busy = signal(false);
  readonly notice = signal('');
  readonly error = signal('');
  readonly canAdd = computed(() => !!this.variant() && this.stock() > 0 && !this.busy());

  constructor() {
    afterNextRender(() => {
      if (typeof window.matchMedia !== 'function') return;
      const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = preference.matches;
      const changed = () => {
        this.reducedMotion = preference.matches;
        this.stopMotion();
      };
      preference.addEventListener('change', changed);
      this.detachPreference = () => preference.removeEventListener('change', changed);
    });
    this.destroyRef.onDestroy(() => {
      this.stopMotion();
      this.detachPreference?.();
    });
  }

  chooseProduct(product: Product, direction = 1): void {
    if (
      !this.pieces().some((piece) => piece.id === product.id) ||
      product.id === this.product()?.id
    )
      return;
    this.selectedProductId.set(product.id);
    this.selectedVariantId.set(null);
    this.angle.set(0);
    this.notice.set('');
    this.error.set('');
    this.playTransition(direction);
  }

  stepProduct(direction: -1 | 1): void {
    const pieces = this.pieces();
    if (pieces.length < 2) return;
    const next = (this.productIndex() + direction + pieces.length) % pieces.length;
    this.chooseProduct(pieces[next]!, direction);
  }

  chooseVariant(id: string): void {
    if (!this.variants().some((variant) => variant.id === id)) return;
    this.selectedVariantId.set(id);
    this.notice.set('');
    this.error.set('');
  }

  chooseScene(scene: Scene): void {
    if (scene === this.scene()) return;
    this.scene.set(scene);
    this.playTransition(0);
  }

  setAngle(value: string | number): void {
    const angle = Number(value);
    this.angle.set(Number.isFinite(angle) ? Math.max(-24, Math.min(24, Math.round(angle))) : 0);
  }

  startDrag(event: PointerEvent): void {
    if (event.button !== 0 || (event.target as Element).closest('button, a, input')) return;
    this.drag = { pointerId: event.pointerId, startX: event.clientX, startAngle: this.angle() };
    this.dragging.set(true);
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  moveDrag(event: PointerEvent): void {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    this.setAngle(this.drag.startAngle + (event.clientX - this.drag.startX) * 0.12);
  }

  stopDrag(event: PointerEvent): void {
    if (event.pointerId !== this.drag?.pointerId) return;
    const target = event.currentTarget as HTMLElement;
    this.drag = undefined;
    this.dragging.set(false);
    if (target.hasPointerCapture?.(event.pointerId)) target.releasePointerCapture(event.pointerId);
  }

  variantLabel(variant: Variant): string {
    return (
      [variant.finish, variant.size ? 'Taille ' + variant.size : ''].filter(Boolean).join(' · ') ||
      'Modèle unique'
    );
  }

  number(index: number): string {
    return String(index + 1).padStart(2, '0');
  }

  async addToCart(): Promise<void> {
    const product = this.product();
    const variant = this.variant();
    if (!product || !variant || !this.canAdd()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await this.cart.add(product, variant, 1);
      this.notice.set(
        product.name + ' — ' + this.variantLabel(variant) + ' a rejoint votre panier.',
      );
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  private stopMotion(): void {
    this.motionEpoch++;
    if (this.transitionFrame !== undefined) cancelAnimationFrame(this.transitionFrame);
    this.transitionFrame = undefined;
    this.animations.forEach((animation) => animation.revert());
    this.animations = [];
  }

  private playTransition(direction: number): void {
    this.stopMotion();
    if (this.reducedMotion || this.destroyRef.destroyed) return;
    const epoch = this.motionEpoch;
    void import('animejs')
      .then(({ animate }) => {
        if (this.reducedMotion || this.destroyRef.destroyed || epoch !== this.motionEpoch) return;
        this.transitionFrame = requestAnimationFrame(() => {
          this.transitionFrame = undefined;
          if (this.reducedMotion || this.destroyRef.destroyed || epoch !== this.motionEpoch) return;
          const product = this.host.nativeElement.querySelector('.studio-product');
          const caption = this.host.nativeElement.querySelector('.studio-caption');
          if (product)
            this.animations.push(
              animate(product, {
                translateX: [direction * 54, 0],
                translateY: [direction === 0 ? 14 : 0, 0],
                rotate: [direction * 8, 0],
                scale: [0.87, 1],
                opacity: [0.25, 1],
                duration: 760,
                ease: 'outExpo',
              }),
            );
          if (caption)
            this.animations.push(
              animate(caption, {
                translateY: [14, 0],
                opacity: [0.3, 1],
                duration: 600,
                ease: 'outExpo',
              }),
            );
        });
      })
      .catch(() => {
        // The shop stays usable if the optional motion chunk cannot be loaded.
      });
  }
}
