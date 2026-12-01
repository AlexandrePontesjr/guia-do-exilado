import { Directive, ElementRef, HostListener, inject, output } from '@angular/core';

/**
 * Avisa quando o usuário clica fora do elemento (ou aperta Esc). Use em qualquer menu, lista ou dica que abre por cima:
 * ponha a diretiva no contêiner que tem o botão E o painel e feche o painel no evento. Regra do app: clicar fora sempre fecha.
 */
@Directive({ selector: '[appClickOutside]' })
export class ClickOutsideDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly appClickOutside = output<void>();

  @HostListener('document:mousedown', ['$event'])
  protected onDown(ev: MouseEvent): void {
    if (!this.host.nativeElement.contains(ev.target as Node)) this.appClickOutside.emit();
  }

  @HostListener('document:keydown.escape')
  protected onEsc(): void {
    this.appClickOutside.emit();
  }
}
