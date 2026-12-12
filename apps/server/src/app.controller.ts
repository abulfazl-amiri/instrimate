import { Controller, Get } from "@nestjs/common";

@Controller()
export class AppController {
  @Get()
  getWelcomeMessage() {
    return { message: "Welcome to Instrimate" };
  }

  @Get("healthz")
  getHealth(): { status: "ok" } {
    return { status: "ok" };
  }
}
