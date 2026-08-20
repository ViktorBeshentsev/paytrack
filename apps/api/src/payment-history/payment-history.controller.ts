import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { AuthUser } from "../auth/session-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { CreatePaymentDto } from "./payment-history.dto";
import { PaymentHistoryService } from "./payment-history.service";

/**
 * Two distinct path prefixes live under this one controller
 * (`subscriptions/:subscriptionId/payments` and `payments/:id`), so the
 * `@Controller()` base path is left bare and each method carries its full
 * sub-path — see `subscriptions.controller.ts` for the single-prefix variant
 * of this same convention.
 */
@ApiTags("payment-history")
@Controller("api")
export class PaymentHistoryController {
  constructor(private readonly paymentHistoryService: PaymentHistoryService) {}

  @Get("subscriptions/:subscriptionId/payments")
  list(@CurrentUser() user: AuthUser, @Param("subscriptionId") subscriptionId: string) {
    return this.paymentHistoryService.list(user!.id, subscriptionId);
  }

  // A literal path, so it doesn't collide with the `:subscriptionId`/`:id`
  // dynamic routes above/below regardless of registration order — kept next
  // to `list` since it's the export counterpart of "all payments".
  @Get("payment-history/export.csv")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="payment-history.csv"')
  exportCsv(@CurrentUser() user: AuthUser) {
    return this.paymentHistoryService.exportCsv(user!.id);
  }

  @Post("subscriptions/:subscriptionId/payments")
  create(
    @CurrentUser() user: AuthUser,
    @Param("subscriptionId") subscriptionId: string,
    @Body() body: CreatePaymentDto,
  ) {
    return this.paymentHistoryService.create(user!.id, subscriptionId, body);
  }

  // No PATCH/PUT endpoint — payment records are immutable by omission.
  @Delete("payments/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthUser, @Param("id") id: string): Promise<void> {
    await this.paymentHistoryService.remove(user!.id, id);
  }
}
