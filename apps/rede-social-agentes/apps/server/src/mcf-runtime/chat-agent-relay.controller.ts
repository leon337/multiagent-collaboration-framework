import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpException,
  Inject,
  Post,
  Req,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { RelayError } from './chat-agent-relay.contracts.js';
import { ChatAgentRelayService } from './chat-agent-relay.service.js';
@Controller('v1/mcf/chat-relay')
export class ChatAgentRelayController {
  constructor(@Inject(ChatAgentRelayService) private readonly relay: ChatAgentRelayService) {}
  @Post('command')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store, private')
  @Header('Pragma', 'no-cache')
  @Header('X-Content-Type-Options', 'nosniff')
  async command(
    @Req() req: FastifyRequest,
    @Body() body: unknown,
  ): Promise<Record<string, unknown>> {
    try {
      const peer = req.raw.socket.remoteAddress;
      if (
        !['127.0.0.1', '::ffff:127.0.0.1'].includes(peer ?? '') ||
        typeof req.headers.host !== 'string' ||
        !/^127\.0\.0\.1(?::[1-9][0-9]{0,4})?$/.test(req.headers.host) ||
        Object.prototype.hasOwnProperty.call(req.headers, 'origin')
      )
        throw new RelayError(403, 'RELAY_LOCAL_TRANSPORT_REQUIRED');
      if (Object.keys(req.query as Record<string, unknown>).length)
        throw new RelayError(400, 'RELAY_QUERY_FORBIDDEN');
      const header = req.headers.authorization;
      const token =
        typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : '';
      const role = this.relay.authorize(token);
      return await this.relay.command(role, body);
    } catch (error) {
      if (error instanceof RelayError) throw new HttpException({ code: error.code }, error.status);
      throw new HttpException({ code: 'RELAY_UNAVAILABLE' }, 503);
    }
  }
}
