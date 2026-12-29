import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const trimmed = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class LoginDto {
  @Transform(trimmed) @IsEmail() @MaxLength(254) email!: string;
  @IsString() @MaxLength(128) password!: string;
}
export class RegisterDto extends LoginDto {
  @MinLength(12)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message:
      'Le mot de passe doit contenir une minuscule, une majuscule et un chiffre.',
  })
  declare password: string;
  @Transform(trimmed)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName!: string;
  @Transform(trimmed)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName!: string;
}
export class AddressDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName!: string;
  @Transform(trimmed)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName!: string;
  @Transform(trimmed) @IsString() @MinLength(3) @MaxLength(200) line1!: string;
  @IsOptional() @Transform(trimmed) @IsString() @MaxLength(200) line2?: string;
  @Transform(trimmed) @Matches(/^\d{5}$/) postalCode!: string;
  @Transform(trimmed) @IsString() @MinLength(2) @MaxLength(100) city!: string;
  @Transform(trimmed) @IsIn(['FR']) countryCode!: string;
  @IsOptional() @Transform(trimmed) @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
}
export class ProductQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(60) limit: number =
    12;
  @IsOptional() @Transform(trimmed) @IsString() @MaxLength(100) search?: string;
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(80)
  category?: string;
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(80)
  material?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000000)
  minPrice?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000000)
  maxPrice?: number;
  @IsOptional() @IsIn(['recent', 'price-asc', 'price-desc']) sort: string =
    'recent';
}
export class QuantityDto {
  @IsInt() @Min(1) @Max(99) quantity!: number;
}
export class CartItemDto extends QuantityDto {
  @IsUUID() variantId!: string;
}
export class MergeCartDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CartItemDto)
  items!: CartItemDto[];
}
export class CheckoutDto {
  @IsUUID() addressId!: string;
  @Transform(trimmed)
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  @Matches(/^[a-zA-Z0-9_-]+$/)
  idempotencyKey!: string;
}
export class CategoryDto {
  @Transform(trimmed) @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @Transform(trimmed)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(100)
  slug!: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
export class ImageDto {
  @Transform(trimmed)
  @IsString()
  @MaxLength(500)
  @Matches(
    /^(?:\/images\/[a-zA-Z0-9_.-]+\.(?:svg|webp|png|jpe?g)|https:\/\/[^\s]+\.(?:webp|png|jpe?g)(?:\?[^\s]*)?)$/,
  )
  url!: string;
  @Transform(trimmed)
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  altText!: string;
}
export class VariantDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @Matches(/^[A-Za-z0-9_-]+$/)
  sku!: string;
  @IsOptional() @Transform(trimmed) @IsString() @MaxLength(50) size?: string;
  @IsOptional() @Transform(trimmed) @IsString() @MaxLength(80) finish?: string;
  @IsInt() @Min(1) @Max(100000000) priceCents!: number;
  @IsInt() @Min(0) @Max(1000000) stockOnHand!: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
export class ProductDto {
  @Transform(trimmed) @IsString() @MinLength(2) @MaxLength(150) name!: string;
  @Transform(trimmed)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(160)
  slug!: string;
  @IsUUID() categoryId!: string;
  @Transform(trimmed)
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  description!: string;
  @Transform(trimmed)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  material!: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => ImageDto)
  images!: ImageDto[];
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => VariantDto)
  variants!: VariantDto[];
}
export class UpdateProductDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;
  @IsOptional()
  @Transform(trimmed)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(160)
  slug?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  description?: string;
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  material?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => ImageDto)
  images?: ImageDto[];
}
export class InventoryDto {
  @IsInt() @Min(0) @Max(1000000) stockOnHand!: number;
  @Transform(trimmed) @IsString() @MinLength(5) @MaxLength(300) reason!: string;
}
export class StatusDto {
  @IsIn(['PREPARING', 'SHIPPED', 'DELIVERED']) status!:
    'PREPARING' | 'SHIPPED' | 'DELIVERED';
}
