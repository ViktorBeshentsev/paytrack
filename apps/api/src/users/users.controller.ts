import { Body, Controller, Get, Patch } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { AuthUser } from "../auth/session-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { UpdateUserDto } from "./users.dto";
import { UsersService } from "./users.service";

@ApiTags("users")
@Controller("api/users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get("me")
  getMe(@CurrentUser() user: AuthUser) {
    return this.usersService.getProfile(user!.id);
  }

  @Patch("me")
  updateMe(@CurrentUser() user: AuthUser, @Body() body: UpdateUserDto) {
    return this.usersService.updateProfile(user!.id, body);
  }
}
