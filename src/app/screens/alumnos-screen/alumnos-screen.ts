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
import { AlumnosService } from '../../services/alumnos-service';
import { NotificationService } from '../../services/tools/notification-service';
import { AlumnoApi } from '../../interfaces/usuarios.interfaces';

@Component({
  selector: 'app-alumnos-screen',
  imports: [...SHARED_IMPORTS, PageHeader],
  templateUrl: './alumnos-screen.html',
  styleUrl: './alumnos-screen.scss',
})
export class AlumnosScreen implements OnInit {
  private authService = inject(AuthService);
  private alumnosService = inject(AlumnosService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);
  private dialog = inject(MatDialog);

  public name_user: string = '';
  public rol: string = '';
  public cargando: boolean = false;
  public filtro: string = '';

  public displayedColumns: string[] = [
    'matricula',
    'nombre',
    'email',
    'fecha_nacimiento',
    'curp',
    'rfc',
    'edad',
    'telefono',
    'ocupacion',
    'editar',
    'eliminar'
  ];

  public dataSource = new MatTableDataSource<AlumnoApi>([]);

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
    // Se obtiene la lista de alumnos al cargar la pantalla
    this.obtenerAlumnos();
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
        case 'fecha_nacimiento':
          return item.fecha_nacimiento ? new Date(item.fecha_nacimiento).getTime() : 0;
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
        item.matricula,
        item.user?.first_name,
        item.user?.last_name,
        item.user?.email,
        item.curp,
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

  // Obtiene la lista de alumnos y la asigna a la tabla
  public obtenerAlumnos(): void {
    this.cargando = true;
    this.alumnosService.obtenerListaAlumnos().pipe(
      finalize(() => this.cargando = false)
    ).subscribe({
      next: (response) => {
        this.dataSource.data = response;
      },
      error: () => this.notificationService.error('No se pudo obtener la lista de alumnos'),
    });
  }

  // idAlumno identifica el registro; idUsuario es la cuenta asociada, que es la que se guarda en la sesión
  public goEditar(idAlumno: number, idUsuario: number): void {
    const userId = Number(this.authService.getUserId());

    if (this.rol === 'administrador' || (this.rol === 'alumno' && userId === idUsuario)) {
      this.router.navigate(['registro-usuarios', 'alumno', idAlumno]);
    } else {
      this.notificationService.error('No tienes permisos para editar este alumno');
    }
  }

  // Abre el modal de confirmación; el modal es quien elimina al alumno (DELETE)
  public delete(idAlumno: number, nombre: string): void {
    // Solo un administrador puede eliminar alumnos
    if (this.rol !== 'administrador') {
      this.notificationService.error('No tienes permisos para eliminar este alumno');
      return;
    }

    this.dialog.open<EliminarUsuarioModal, DatosModalEliminar, boolean>(EliminarUsuarioModal, {
      data: { id: idAlumno, rol: 'alumno', nombre },
      panelClass: 'modal-eliminar',
      width: '420px',
      maxWidth: '92vw',
      autoFocus: 'dialog',
    }).afterClosed().subscribe((eliminado) => {
      if (eliminado) {
        this.notificationService.success('Alumno eliminado correctamente');
        this.obtenerAlumnos();
      }
    });
  }
}