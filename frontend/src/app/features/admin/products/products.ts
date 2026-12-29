import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../../core/services/api';
import { Product, Category, Variant } from '../../../core/models/models';

@Component({
  imports: [CommonModule, FormsModule, RouterLink],
  selector: 'app-products',
  styleUrl: './products.css',
  templateUrl: './products.html',
})
export class Products implements OnInit {
  private readonly api = inject(Api);
  readonly products = signal<Product[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly showEditor = signal(false);
  editingId = '';
  categoryId = '';
  categoryForm = { name: '', slug: '', isActive: true };
  editor = this.emptyEditor();
  newVariant = this.emptyVariant();
  variantEditors: VariantEditor[] = [];
  ngOnInit(): void {
    void this.load();
  }
  async load(): Promise<void> {
    try {
      const [products, categories] = await Promise.all([
        this.api.get<Product[]>('/admin/products'),
        this.api.get<Category[]>('/admin/categories'),
      ]);
      this.products.set(products);
      this.categories.set(categories);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
  private emptyEditor() {
    return {
      name: '',
      slug: '',
      description: '',
      material: '',
      categoryId: '',
      isActive: true,
      imageUrl: '/images/product-1.svg',
      imageAlt: '',
    };
  }
  private emptyVariant() {
    return { sku: '', size: '', finish: '', price: 85, stock: 10 };
  }
  newProduct(): void {
    this.editingId = '';
    this.editor = this.emptyEditor();
    this.newVariant = this.emptyVariant();
    this.variantEditors = [];
    this.showEditor.set(true);
    this.error.set('');
    this.message.set('');
  }
  edit(product: Product): void {
    this.editingId = product.id;
    this.editor = {
      name: product.name,
      slug: product.slug,
      description: product.description,
      material: product.material,
      categoryId: product.category.id,
      isActive: product.isActive ?? true,
      imageUrl: product.images[0]?.url ?? '',
      imageAlt: product.images[0]?.altText ?? product.name,
    };
    this.variantEditors = product.variants.map((variant) => ({
      ...variant,
      size: variant.size ?? '',
      finish: variant.finish ?? '',
      price: variant.priceCents / 100,
      stock: variant.stockOnHand,
      reason: '',
    }));
    this.newVariant = this.emptyVariant();
    this.showEditor.set(true);
    this.error.set('');
    this.message.set('');
  }
  private async action(task: () => Promise<unknown>, success: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      await task();
      await this.load();
      this.message.set(success);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
  async save(): Promise<void> {
    const { imageUrl, imageAlt, ...product } = this.editor;
    const body = { ...product, images: [{ url: imageUrl, altText: imageAlt }] };
    await this.action(async () => {
      if (this.editingId) await this.api.patch('/admin/products/' + this.editingId, body);
      else {
        const created = await this.api.post<Product>('/admin/products', {
          ...body,
          variants: [this.variantBody()],
        });
        this.editingId = created.id;
      }
    }, 'Le bijou a été enregistré.');
    if (!this.error()) {
      const product = this.products().find((item) => item.id === this.editingId);
      if (product) this.edit(product);
      this.message.set('Le bijou a été enregistré.');
    }
  }
  toggle(product: Product): Promise<void> {
    return this.action(
      () => this.api.patch('/admin/products/' + product.id, { isActive: !product.isActive }),
      'La publication du bijou a été mise à jour.',
    );
  }
  private variantBody() {
    return {
      sku: this.newVariant.sku,
      size: this.newVariant.size || undefined,
      finish: this.newVariant.finish || undefined,
      priceCents: Math.round(Number(this.newVariant.price) * 100),
      stockOnHand: Number(this.newVariant.stock),
      isActive: true,
    };
  }
  async addVariant(): Promise<void> {
    await this.action(
      () => this.api.post('/admin/products/' + this.editingId + '/variants', this.variantBody()),
      'La variante a été créée.',
    );
    this.refreshEditor();
  }
  async saveVariant(variant: VariantEditor): Promise<void> {
    await this.action(
      () =>
        this.api.patch('/admin/products/' + this.editingId + '/variants/' + variant.id, {
          sku: variant.sku,
          size: variant.size,
          finish: variant.finish,
          priceCents: Math.round(Number(variant.price) * 100),
          isActive: variant.isActive,
        }),
      'La variante a été enregistrée.',
    );
    this.refreshEditor();
  }
  async saveStock(variant: VariantEditor): Promise<void> {
    await this.action(
      () =>
        this.api.patch('/admin/inventory/' + variant.id, {
          stockOnHand: Number(variant.stock),
          reason: variant.reason,
        }),
      'Le stock a été ajusté et le motif enregistré.',
    );
    this.refreshEditor();
  }
  private refreshEditor(): void {
    if (!this.error()) {
      const product = this.products().find((item) => item.id === this.editingId);
      if (product) {
        const success = this.message();
        this.edit(product);
        this.message.set(success);
      }
    }
  }
  stockOf(product: Product): number {
    return product.variants.reduce((sum, variant) => sum + variant.availableStock, 0);
  }
  reservedOf(product: Product): number {
    return product.variants.reduce((sum, variant) => sum + variant.stockReserved, 0);
  }
  editCategory(category: Category): void {
    this.categoryId = category.id;
    this.categoryForm = {
      name: category.name,
      slug: category.slug,
      isActive: category.isActive ?? true,
    };
  }
  resetCategory(): void {
    this.categoryId = '';
    this.categoryForm = { name: '', slug: '', isActive: true };
  }
  async saveCategory(): Promise<void> {
    await this.action(
      () =>
        this.categoryId
          ? this.api.patch('/admin/categories/' + this.categoryId, this.categoryForm)
          : this.api.post('/admin/categories', this.categoryForm),
      'La catégorie a été enregistrée.',
    );
    if (!this.error()) this.resetCategory();
  }
  async toggleCategory(): Promise<void> {
    this.categoryForm.isActive = !this.categoryForm.isActive;
    await this.saveCategory();
  }
}
interface VariantEditor extends Variant {
  price: number;
  stock: number;
  reason: string;
}
