import { Module } from "@nestjs/common";
import { KnownServicesController } from "./known-services.controller";
import { KnownServicesService } from "./known-services.service";

@Module({
  controllers: [KnownServicesController],
  providers: [KnownServicesService],
  exports: [KnownServicesService],
})
export class KnownServicesModule {}
