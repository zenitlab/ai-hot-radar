import { Controller, Get, Post, Param, Query, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/admin.guard';
import { DigestService } from './digest.service';

@Controller('api/digest')
export class DigestController {
  constructor(private readonly digestService: DigestService) {}

  @Get('today')
  getToday() {
    return this.digestService.getTodayDigest();
  }

  /** Manually generate digest. date defaults to today (Beijing time). */
  @UseGuards(AdminGuard)
  @Post('generate')
  async generate(@Query('date') date?: string) {
    const target = date || this.digestService.getBeijingDatePublic();
    await this.digestService.generateDigest(target);
    return { message: `Digest generated for ${target}` };
  }

  /** Write (or rewrite) the English edition of one digest. Spends model calls. */
  @UseGuards(AdminGuard)
  @Post('translate-en')
  async translateEn(@Query('date') date?: string) {
    const target = date || this.digestService.getBeijingDatePublic();
    return { date: target, result: await this.digestService.translateDigestEn(target, true) };
  }

  @Get('recent')
  getRecent() {
    return this.digestService.getRecentDigests();
  }

  @Get(':date')
  getByDate(@Param('date') date: string) {
    return this.digestService.getDigestByDate(date);
  }
}
