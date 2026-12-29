import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../../core/services/api';
import { Motion } from '../../../core/services/motion';
import { Product, ProductPage } from '../../../core/models/models';
import { ProductCard } from '../../../shared/product-card/product-card';
import { AuraStudio } from '../components/aura-studio/aura-studio';
import { HomeCollection } from '../home-products-resolver';

@Component({
  selector: 'app-home',
  imports: [RouterLink, ProductCard, AuraStudio],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  private readonly motion = inject(Motion);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  readonly products = signal<Product[]>([]);
  readonly featured = computed(() => this.products().slice(0, 4));
  readonly loading = signal(true);
  readonly error = signal('');
  readonly selectedScene = signal(0);
  readonly scenes = [
    {
      name: 'Lumière brute',
      image: '/images/hero.jpg',
      alt: 'Créoles dorées sur une pierre dans la lumière du soleil',
    },
    {
      name: 'Geste libre',
      image: '/images/atelier.jpg',
      alt: 'Une main tient une chaîne dorée et son pendentif',
    },
  ];
  readonly scene = computed(() => this.scenes[this.selectedScene()]!);
  readonly collections = [
    {
      slug: 'bagues',
      name: 'Bagues',
      detail: 'Le détail au bout des doigts.',
      image: '/images/product-1.svg',
      number: '01',
    },
    {
      slug: 'colliers',
      name: 'Colliers',
      detail: 'Tout près de vous.',
      image: '/images/product-2.svg',
      number: '02',
    },
    {
      slug: 'bracelets',
      name: 'Bracelets',
      detail: 'Libres de suivre le mouvement.',
      image: '/images/product-4.svg',
      number: '03',
    },
    {
      slug: 'boucles-oreilles',
      name: 'Boucles',
      detail: 'Un peu de lumière en plus.',
      image: '/images/product-3.svg',
      number: '04',
    },
  ];

  constructor() {
    afterNextRender(() => {
      const dispose = this.motion.mount(this.host.nativeElement);
      this.destroyRef.onDestroy(dispose);
    });
  }
  ngOnInit(): void {
    const collection = this.route.snapshot.data['collection'] as HomeCollection | undefined;
    if (collection) {
      this.products.set(collection.items);
      this.error.set(collection.error);
      this.loading.set(false);
    } else {
      void this.load();
    }
  }
  selectScene(index: number): void {
    if (index === this.selectedScene() || !this.scenes[index]) return;
    this.selectedScene.set(index);
    const frame = this.host.nativeElement.querySelector<HTMLElement>('.hero-primary-media');
    if (frame) this.motion.reframe(frame);
  }
  enterStudio(event: Event): void {
    event.preventDefault();
    this.motion.scrollTo(this.host.nativeElement.querySelector<HTMLElement>('#studio'));
  }
  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.products.set(
        (await this.api.get<ProductPage>('/products', { limit: 8, sort: 'recent' })).items,
      );
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
