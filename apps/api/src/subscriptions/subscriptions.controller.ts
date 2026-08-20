import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { AuthUser } from "../auth/session-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import {
  CreateSubscriptionDto,
  ListSubscriptionsQueryDto,
  UpdateSubscriptionDto,
} from "./subscriptions.dto";
import { SubscriptionsService } from "./subscriptions.service";

@ApiTags("subscriptions")
@Controller("api/subscriptions")
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: ListSubscriptionsQueryDto) {
    return this.subscriptionsService.findAll(user!.id, query);
  }

  // Registered before the `:id` route below: NestJS route matching is
  // order-sensitive, and a literal path like "export.csv" would otherwise be
  // captured by `GET :id` first.
  @Get("export.csv")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="subscriptions.csv"')
  exportCsv(@CurrentUser() user: AuthUser) {
    return this.subscriptionsService.exportCsv(user!.id);
  }

  @Get(":id")
  findOne(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.subscriptionsService.findOne(user!.id, id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() body: CreateSubscriptionDto) {
    return this.subscriptionsService.create(user!.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() body: UpdateSubscriptionDto,
  ) {
    return this.subscriptionsService.update(user!.id, id, body);
  }

  @Delete(":id")
  remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.subscriptionsService.remove(user!.id, id);
  }
}
