import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../shared/shared.imports';
import { PageHeader } from '../../partials/page-header/page-header';
import { EliminarUsuarioModal, DatosModalEliminar } from '../../modals/eliminar-usuario-modal/eliminar-usuario-modal';
import { AuthService } from '../../services/auth-service';
import { MaestrosService } from '../../services/maestros-service';
import { NotificationService } from '../../services/tools/notification-service';
import { MaestroApi } from '../../interfaces/usuarios.interfaces';
import { MatSort } from '@angular/material/sort';

@Component({
  selector: 'app-maestros-screen',
  imports: [...SHARED_IMPORTS, PageHeader],
  templateUrl: './maestros-screen.html',
  styleUrl: './maestros-screen.scss',
})
export class MaestrosScreen implements OnInit {
  private authService = inject(AuthService);
  private maestrosService = inject(MaestrosService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);
  private dialog = inject(MatDialog);

  public name_user: string = '';
  public rol: string = '';
  public cargando: boolean = false;
  public filtro: string = '';

  public displayedColumns: string[] = [
    'id_trabajador',
    'nombre',
    'email',
    'fecha_nacimiento',
    'telefono',
    'rfc',
    'cubiculo',
    'area_investigacion',
    'materias_array',
    'editar',
    'eliminar'
  ];

  public dataSource = new MatTableDataSource<MaestroApi>([]);

  // La tabla está dentro de un @if, por eso el paginador se asigna cuando aparece en la vista
  @ViewChild(MatPaginator) set paginator(paginator: MatPaginator | undefined) {
    if (paginator) {
      this.dataSource.paginator = paginator;
    }
  }


  @ViewChild(MatSort) set sort(sort: MatSort | undefined) {
    if (sort) {
      this.dataSource.sort = sort;
    }
  }

  ngOnInit(): void {
    this.name_user = this.authService.getUserCompleteName();
    this.rol = this.authService.getUserRole();
    this.configurarTabla();
    this.obtenerMaestros();
  }



private normalizar(valor: unknown): string {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

private configurarTabla(): void {
  this.dataSource.sortingDataAccessor = (item, property) => {
    switch (property) {
      case 'nombre':
        return this.normalizar(`${item.user?.first_name} ${item.user?.last_name}`);
      case 'email':
        return this.normalizar(item.user?.email);
      case 'fecha_nacimiento':
        return item.fecha_nacimiento ? new Date(item.fecha_nacimiento).getTime() : 0;
      default: {
        const valor = (item as any)[property];
        return typeof valor === 'string' ? valor.toLowerCase() : (valor ?? '');
      }
    }
  };

  this.dataSource.filterPredicate = (item, filtro) => {
    const texto = this.normalizar([
      item.id_trabajador,
      item.user?.first_name,
      item.user?.last_name,
      item.user?.email,
      item.fecha_nacimiento,
      item.telefono,
      item.rfc,
      item.cubiculo,
      item.area_investigacion,
      (item.materias_array ?? []).join(' '),
    ].join(' '));
    return texto.includes(filtro);
  };
}

public applyFilter(event: Event): void {
  const valor = (event.target as HTMLInputElement).value;
  this.filtro = valor;
  this.dataSource.filter = this.normalizar(valor);
}

  public obtenerMaestros(): void {
    this.cargando = true;
    this.maestrosService.obtenerListaMaestros().subscribe({
      next: (response) => {
        this.dataSource.data = response;
        this.cargando = false;
      },
      error: () => {
        this.cargando = false;
        this.notificationService.error('No se pudo obtener la lista de maestros');
      }
    });
  }

  // idMaestro identifica el registro; idUsuario es la cuenta asociada, que es la que se guarda en la sesión
  public goEditar(idMaestro: number, idUsuario: number): void {
    const userId = Number(this.authService.getUserId());

    if (this.rol === 'administrador' || (this.rol === 'maestro' && userId === idUsuario)) {
      // La ruta de edición se habilitará cuando se implemente la actualización
      this.router.navigate(['registro-usuarios', 'maestro', idMaestro]);
    } else {
      this.notificationService.error('No tienes permisos para editar este maestro');
    }
  }

  // Abre el modal de confirmación; el modal es quien borra al maestro (DELETE)
  public delete(idMaestro: number, idUsuario: number, nombre: string): void {
    const esPropioRegistro = idUsuario === Number(this.authService.getUserId());

    // El administrador puede eliminar a cualquier maestro; un maestro solo su propio registro
    if (this.rol !== 'administrador' && !(this.rol === 'maestro' && esPropioRegistro)) {
      this.notificationService.error('No tienes permisos para eliminar este maestro');
      return;
    }

    this.dialog.open<EliminarUsuarioModal, DatosModalEliminar, boolean>(EliminarUsuarioModal, {
      data: { id: idMaestro, rol: 'maestro', nombre },
      panelClass: 'modal-eliminar',
      width: '420px',
      maxWidth: '92vw',
      autoFocus: 'dialog',
    }).afterClosed().subscribe((eliminado) => {
      if (!eliminado) {
        return;
      }

      // Si el maestro eliminó su propia cuenta, su sesión ya no es válida
      if (esPropioRegistro) {
        this.authService.destroyUser();
        this.notificationService.success('Tu cuenta fue eliminada correctamente');
        this.router.navigate(['/login']);
        return;
      }

      this.notificationService.success('Maestro eliminado correctamente');
      this.obtenerMaestros();
    });
  }
}
