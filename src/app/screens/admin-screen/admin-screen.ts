import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { MatSort } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { finalize } from 'rxjs';
import { SHARED_IMPORTS } from '../../shared/shared.imports';
import { PageHeader } from '../../partials/page-header/page-header';
import { EliminarUsuarioModal, DatosModalEliminar } from '../../modals/eliminar-usuario-modal/eliminar-usuario-modal';
import { AuthService } from '../../services/auth-service';
import { AdministradoresService } from '../../services/administradores-service';
import { NotificationService } from '../../services/tools/notification-service';
import { AdministradorApi } from '../../interfaces/usuarios.interfaces';

@Component({
  selector: 'app-admin-screen',
  imports: [...SHARED_IMPORTS, PageHeader],
  templateUrl: './admin-screen.html',
  styleUrl: './admin-screen.scss',
})
export class AdminScreen implements OnInit {
  private authService = inject(AuthService);
  private administradoresService = inject(AdministradoresService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);
  private dialog = inject(MatDialog);

  public name_user: string = '';
  public rol: string = '';
  public cargando: boolean = false;
  public filtro: string = '';

  public displayedColumns: string[] = [
    'clave_admin',
    'nombre',
    'email',
    'rfc',
    'ocupacion',
    'editar',
    'eliminar'
  ];

  public dataSource = new MatTableDataSource<AdministradorApi>([]);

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
    // El nombre y el rol se toman de las cookies de sesión guardadas al iniciar sesión
    this.name_user = this.authService.getUserCompleteName();
    this.rol = this.authService.getUserRole();
    this.configurarTabla();
    // Se obtiene la lista de administradores al cargar la pantalla
    this.obtenerAdmins();
  }

  // Quita acentos y mayúsculas para que el filtro y el orden sean más tolerantes
  private normalizar(valor: unknown): string {
    return String(valor ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  private configurarTabla(): void {
    // El sort por defecto no entiende propiedades anidadas (user.first_name),
    // así que se indica de dónde sacar el valor de cada columna
    this.dataSource.sortingDataAccessor = (item, property) => {
      switch (property) {
        case 'nombre':
          return this.normalizar(`${item.user?.first_name} ${item.user?.last_name}`);
        case 'email':
          return this.normalizar(item.user?.email);
        case 'edad':
          return Number(item.edad) || 0;
        default: {
          const valor = (item as any)[property];
          return typeof valor === 'string' ? valor.toLowerCase() : (valor ?? '');
        }
      }
    };

    // El filtro busca en todas las columnas de datos
    this.dataSource.filterPredicate = (item, filtro) => {
      const texto = this.normalizar([
        item.clave_admin,
        item.user?.first_name,
        item.user?.last_name,
        item.user?.email,
        item.rfc,
        item.edad,
        item.telefono,
        item.ocupacion,
      ].join(' '));
      return texto.includes(filtro);
    };
  }

  public applyFilter(event: Event): void {
    const valor = (event.target as HTMLInputElement).value;
    this.filtro = valor;
    this.dataSource.filter = this.normalizar(valor);
  }

  // Obtiene la lista de administradores y la asigna a la tabla
  public obtenerAdmins(): void {
    this.cargando = true;
    this.administradoresService.obtenerListaAdmins().pipe(
      finalize(() => this.cargando = false)
    ).subscribe({
      next: (response) => {
        this.dataSource.data = response;
        console.log('Lista de administradores:', response);
      },
      error: () => this.notificationService.error('No se pudo obtener la lista de administradores'),
    });
  }

  // Redirige al formulario de registro en modo edición para el administrador seleccionado
  public goEditar(idUser: number): void {
    this.router.navigate(['registro-usuarios', 'administrador', idUser]);
  }

  // Abre el modal de confirmación; el modal es quien desactiva al administrador (PATCH)
  public delete(idAdmin: number, idUsuario: number, nombre: string): void {
    // Un administrador no puede desactivar su propia cuenta porque se quedaría sin acceso
    if (idUsuario === Number(this.authService.getUserId())) {
      this.notificationService.error('No puedes eliminar tu propia cuenta de administrador');
      return;
    }

    this.dialog.open<EliminarUsuarioModal, DatosModalEliminar, boolean>(EliminarUsuarioModal, {
      data: { id: idAdmin, rol: 'administrador', nombre },
      panelClass: 'modal-eliminar',
      width: '420px',
      maxWidth: '92vw',
      autoFocus: 'dialog',
    }).afterClosed().subscribe((eliminado) => {
      if (eliminado) {
        this.notificationService.success('Administrador eliminado correctamente');
        this.obtenerAdmins();
      }
    });
  }
}
