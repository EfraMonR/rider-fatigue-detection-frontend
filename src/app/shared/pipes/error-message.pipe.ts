import { Pipe, PipeTransform } from '@angular/core';
import { getErrorMessage } from '../../core/errors/error-dictionary';

@Pipe({ name: 'errorMessage', standalone: true })
export class ErrorMessagePipe implements PipeTransform {
  transform(errorCode: string): string {
    return getErrorMessage(errorCode);
  }
}
