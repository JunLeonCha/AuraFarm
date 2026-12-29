import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service.js';
import { AddressDto } from '../../application/dtos.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../../application/types.js';
@ApiTags('Adresses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('me/addresses')
export class UsersController {
  constructor(@Inject(UsersService) private readonly users: UsersService) {}
  @Get() list(@Req() req: AuthenticatedRequest) {
    return this.users.addresses(req.user.id);
  }
  @Post() create(@Req() req: AuthenticatedRequest, @Body() dto: AddressDto) {
    return this.users.saveAddress(req.user.id, dto);
  }
  @Patch(':id') update(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddressDto,
  ) {
    return this.users.saveAddress(req.user.id, dto, id);
  }
}
