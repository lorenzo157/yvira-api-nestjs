import { Controller, Get, Param, Res, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { EnvVars } from '../config-loader';
import * as fs from 'fs';
import * as path from 'path';
import * as mime from 'mime-types';

// It needs a session: the web sends it in the cookie and the app in the Authorization header
@Controller('api/files')
export class FileController {
  private readonly storagePath: string;

  constructor(private readonly configService: ConfigService) {
    this.storagePath = this.configService.get(EnvVars.localStoragePath);
  }

  @Get('*path')
  async serveFile(@Param('path') filePath: string[], @Res() res: Response) {
    try {
      const relativePath = Array.isArray(filePath) ? filePath.join('/') : filePath;
      const storageRoot = path.resolve(process.cwd(), this.storagePath);
      const fullPath = path.resolve(storageRoot, relativePath);

      // Never serve anything outside the storage folder (e.g. ../../etc/passwd)
      if (!fullPath.startsWith(storageRoot + path.sep)) {
        throw new NotFoundException('File not found');
      }

      // Check if file exists
      if (!fs.existsSync(fullPath)) {
        throw new NotFoundException('File not found');
      }

      // Get file stats to check if it's actually a file
      const stats = fs.statSync(fullPath);
      if (!stats.isFile()) {
        throw new NotFoundException('File not found');
      }

      // Set appropriate content type
      const mimeType = mime.lookup(fullPath) || 'application/octet-stream';
      res.set('Content-Type', mimeType);

      // Each photo has its own name, so it never changes. Private: only the browser of the user can keep it
      res.set('Cache-Control', 'private, max-age=31536000, immutable'); // 1 year

      // Stream the file
      const fileStream = fs.createReadStream(fullPath);
      fileStream.pipe(res);
    } catch (error) {
      console.log('Error serving file:', error);
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw new NotFoundException('File not found');
    }
  }
}
