import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  Req,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { Response } from 'express';
import { GstService } from './gst.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums';

@Controller('gst')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN, UserRole.MASTER_ADMIN)
export class GstController {
  constructor(private readonly gstService: GstService) {}

  // Static routes first
  @Get('statements')
  async list(@Req() req) {
    const businessId = req.user.businessId;
    return this.gstService.listStatements(businessId);
  }

  @Post('statements/:year/:month/generate')
  async generate(@Req() req, @Param('month') month: string, @Param('year') year: string) {
    const businessId = req.user.businessId;
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);
    if (!m || !y) throw new BadRequestException('Invalid month/year');
    return this.gstService.generateStatement(businessId, m, y);
  }

  // Dynamic routes after
  @Get('statements/:year/:month')
  async getOne(@Req() req, @Param('month') month: string, @Param('year') year: string) {
    const businessId = req.user.businessId;
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);
    if (!m || !y) throw new BadRequestException('Invalid month/year');
    return this.gstService.ensureGenerated(businessId, m, y);
  }

  @Post('statements/:year/:month/file')
  async markFiled(
    @Req() req,
    @Param('month') month: string,
    @Param('year') year: string,
    @Body() body: { filedDate?: string; acknowledgementNo?: string; attachmentUrl?: string },
  ) {
    const businessId = req.user.businessId;
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);
    if (!m || !y) throw new BadRequestException('Invalid month/year');
    return this.gstService.markFiled(businessId, m, y, {
      filedDate: body.filedDate,
      acknowledgementNo: body.acknowledgementNo,
      attachmentUrl: body.attachmentUrl,
      filedByUserId: req.user.id,
    });
  }

  @Get('statements/:year/:month/download/xlsx')
  async downloadCsv(
    @Req() req,
    @Param('month') month: string,
    @Param('year') year: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const businessId = req.user.businessId;
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);
    if (!m || !y) throw new BadRequestException('Invalid month/year');
    const { filename, csv } = await this.gstService.exportCsv(businessId, m, y);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return csv;
  }

  @Get('statements/:year/:month/download/pdf')
  async downloadPdf(
    @Req() req,
    @Param('month') month: string,
    @Param('year') year: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const businessId = req.user.businessId;
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);
    if (!m || !y) throw new BadRequestException('Invalid month/year');
    const { filename, html } = await this.gstService.exportPdfPlaceholder(businessId, m, y);
    res.setHeader('Content-Type', 'text/html');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return html;
  }
}
