import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { CreateKnownServiceDto, SearchKnownServicesQueryDto } from "./known-services.dto";
import { KnownServicesService } from "./known-services.service";

@ApiTags("known-services")
@Controller("api/known-services")
export class KnownServicesController {
  constructor(private readonly knownServicesService: KnownServicesService) {}

  @Get()
  search(@Query() query: SearchKnownServicesQueryDto) {
    return this.knownServicesService.search(query.q);
  }

  @Post()
  create(@Body() body: CreateKnownServiceDto) {
    return this.knownServicesService.create(body);
  }
}
