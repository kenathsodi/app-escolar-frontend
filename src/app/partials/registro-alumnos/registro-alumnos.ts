import { Component, inject, Input, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { DateAdapter, MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerInputEvent } from '@angular/material/datepicker';
import { SHARED_IMPORTS } from '../../shared/shared.imports';
import { AlumnosService } from '../../services/alumnos-service';
import { AuthService } from '../../services/auth-service';
import { NotificationService } from '../../services/tools/notification-service';
import { DatosEnvioAlumno, ErroresFormulario, RegistroAlumno } from '../../interfaces/usuarios.interfaces';
import { mensajeError } from '../../shared/mensaje-error';
import { soloLetras } from '../../shared/utils-formulario';
import { AdaptadorFechaEs, FORMATOS_FECHA_ES } from '../../shared/adaptador-fecha-es';

@Component({
  selector: 'app-registro-alumnos',
  imports: [...SHARED_IMPORTS],
  providers: [
    provideNativeDateAdapter(FORMATOS_FECHA_ES),
    { provide: DateAdapter, useClass: AdaptadorFechaEs },
    { provide: MAT_DATE_LOCALE, useValue: 'es-MX' },
  ],
  templateUrl: './registro-alumnos.html',
  styleUrl: './registro-alumnos.scss',
})
export class RegistroAlumnos implements OnInit {
  @Input() rol: string = '';
  // Modo edición: el formulario se llena con los datos del alumno con id "idUser"
  @Input() editar: boolean = false;
  @Input() idUser: number = 0;

  //Inyectar el servicio Location para poder regresar a la página anterior
  private location = inject(Location);
  //Inyectar el servicio de alumnos para poder registrar y actualizar los datos del alumno
  private alumnosService = inject(AlumnosService);
  private authService = inject(AuthService);
  //Inyectar el servicio de notificaciones para mostrar mensajes al usuario
  private notificationService = inject(NotificationService);

  //Declarar las variables para el formulario de registro
  public alumno: RegistroAlumno = this.alumnosService.esquemaAlumno();
  public errors: ErroresFormulario = {};
  // Evita envíos duplicados y deshabilita el formulario mientras se cargan los datos
  public enviando: boolean = false;
  public cargando: boolean = false;

  //Variables para el campo de contraseña
  public hide_1: boolean = false;
  public hide_2: boolean = false;
  public inputType_1: string = 'password';
  public inputType_2: string = 'password';

  // Fecha que muestra el datepicker; el valor que se envía se guarda en alumno.fecha_nacimiento
  public fechaVisual: Date | null = null;

  public soloLetras = soloLetras;

  ngOnInit(): void {
    this.alumno.rol = this.rol || 'alumno';

    if (this.editar) {
      this.cargarAlumno();
    }
  }

  public regresar(): void {
    this.location.back();
  }

  public showPassword(): void {
    this.inputType_1 = this.hide_1 ? 'password' : 'text';
    this.hide_1 = !this.hide_1;
  }

  public showPwdConfirmar(): void {
    this.inputType_2 = this.hide_2 ? 'password' : 'text';
    this.hide_2 = !this.hide_2;
  }

  public registrar(): void {
    this.errors = this.alumnosService.validarAlumno(this.alumno, false);

    // Si hay errores de validación, no se procede con el registro
    if (Object.keys(this.errors).length > 0) {
      return;
    }

    //Asegurar que el rol se envíe al backend
    this.alumno.rol = this.rol || 'alumno';

    this.enviando = true;
    this.alumnosService.registrarAlumno(this.datosParaEnvio()).subscribe({
      next: () => {
        this.enviando = false;
        this.notificationService.success('Alumno registrado correctamente');
        this.regresar();
      },
      error: (error) => {
        this.enviando = false;
        this.notificationService.error(mensajeError(error, 'Error al registrar el alumno'));
      }
    });
  }

  public actualizar(): void {
    this.errors = this.alumnosService.validarAlumno(this.alumno, true);

    if (Object.keys(this.errors).length > 0) {
      return;
    }

    this.enviando = true;
    this.alumnosService.actualizarAlumno(this.datosParaEnvio()).subscribe({
      next: () => {
        this.enviando = false;
        // Si el usuario editó su propio perfil, se refresca el nombre mostrado en la sesión
        if (this.alumno.email === this.authService.getUserEmail()) {
          this.authService.actualizarNombreSesion(this.alumno.first_name, this.alumno.last_name);
        }
        this.notificationService.success('Alumno actualizado correctamente');
        this.regresar();
      },
      error: (error) => {
        this.enviando = false;
        this.notificationService.error(mensajeError(error, 'Error al actualizar el alumno'));
      }
    });
  }

  // Se ejecuta al elegir una fecha en el calendario o al escribirla en el campo
  public changeFecha(event: MatDatepickerInputEvent<Date>): void {
    this.alumno.fecha_nacimiento = event.value;
  }

  // Obtiene los datos del alumno por su id y los muestra en el formulario
  private cargarAlumno(): void {
    this.cargando = true;
    this.alumnosService.obtenerAlumnoPorID(this.idUser).subscribe({
      next: (response) => {
        this.alumno = this.alumnosService.alumnosAFormulario(response);
        this.fechaVisual = this.alumno.fecha_nacimiento;
        this.cargando = false;
      },
      error: (error) => {
        this.cargando = false;
        this.notificationService.error(mensajeError(error, 'No se pudieron obtener los datos del alumno'));
        this.regresar();
      }
    });
  }

  // El backend espera la fecha como YYYY-MM-DD; la validación garantiza que no es nula
  private datosParaEnvio(): DatosEnvioAlumno {
    return {
      ...this.alumno,
      fecha_nacimiento: this.formatearFecha(this.alumno.fecha_nacimiento as Date),
    };
  }

  private formatearFecha(fecha: Date): string {
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${fecha.getFullYear()}-${mes}-${dia}`;
  }
}