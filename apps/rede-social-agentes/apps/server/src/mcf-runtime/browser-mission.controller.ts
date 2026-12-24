import { Body, Controller, HttpCode, Inject, Post, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';

import { parseBody } from '../http/parse-body.js';
import type { AuthenticatedHumanRequest } from '../identity/authenticated-request.js';
import { SessionAuthGuard } from '../identity/session-auth.guard.js';
import { McfRuntimeTokenGuard } from './runtime-token.guard.js';
import type { FastifyRequest } from 'fastify';
import { BrowserMissionAuthorizationService } from './browser-mission-authorization.service.js';

const instanceId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/u);
const grantSchema = z
  .object({
    missionId: z.string().trim().min(1).max(128),
    instanceId,
    allowedOrigins: z.array(z.string().url()).min(1).max(12),
    durationMinutes: z.number().int().min(1).max(480).optional(),
  })
  .strict();
const actionSchema = z
  .object({
    grantToken: z.string().min(40).max(128),
    actionId: z.string().uuid(),
    toolName: z.enum([
      'cockpit_health',
      'cockpit_state',
      'cockpit_text',
      'cockpit_interactive',
      'cockpit_accessibility',
      'cockpit_navigate',
      'cockpit_click',
      'cockpit_find_click',
      'cockpit_type',
      'cockpit_action',
      'cockpit_capture',
    ]),
    arguments: z.record(z.string(), z.unknown()),
  })
  .strict();
const revokeSchema = z.object({ grantToken: z.string().min(40).max(128) }).strict();

@Controller('v1/mcf/browser-missions')
export class BrowserMissionController {
  constructor(
    @Inject(BrowserMissionAuthorizationService)
    private readonly browser: BrowserMissionAuthorizationService,
  ) {}

  @Post('authorize')
  @UseGuards(SessionAuthGuard)
  @HttpCode(201)
  async authorize(@Body() body: unknown, @Req() req: AuthenticatedHumanRequest) {
    const input = parseBody<z.infer<typeof grantSchema>>(grantSchema, body, req.id);
    return this.browser.issue(
      {
        accountId: req.authenticatedHuman.accountId,
        sessionId: req.authenticatedHuman.sessionId,
      },
      input,
    );
  }

  @Post('execute')
  @UseGuards(McfRuntimeTokenGuard)
  @HttpCode(200)
  async execute(@Body() body: unknown, @Req() req: FastifyRequest) {
    const input = parseBody<z.infer<typeof actionSchema>>(actionSchema, body, req.id);
    return this.browser.executeDelegated(input);
  }

  @Post('revoke')
  @UseGuards(SessionAuthGuard)
  @HttpCode(200)
  async revoke(@Body() body: unknown, @Req() req: AuthenticatedHumanRequest) {
    const input = parseBody<z.infer<typeof revokeSchema>>(revokeSchema, body, req.id);
    await this.browser.revoke(
      {
        accountId: req.authenticatedHuman.accountId,
        sessionId: req.authenticatedHuman.sessionId,
      },
      input.grantToken,
    );
    return { revoked: true };
  }
}
