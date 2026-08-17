import { Module } from "@nestjs/common";
import { DashboardModule } from "../dashboard/dashboard.module";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";

@Module({
  imports: [DashboardModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
