import { Component, inject, Input, OnInit } from '@angular/core';
import { SHARED_IMPORTS } from '../../shared/shared.imports';
import { Location } from '@angular/common';
import { MatDatepickerInputEvent, MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { AlumnosService } from '../../services/alumnos-service';
import { FechaService, FORMATOS_FECHA } from '../../services/tools/fecha-service';
import { DatosAlumno } from '../../interfaces/usuarios.interfaces';
import { NotificationService } from '../../services/tools/notification-service';

@Component({
  selector: 'app-registro-alumnos',
  imports: [
    ...SHARED_IMPORTS,
    MatDatepickerModule
  ],
  //Adaptador de fechas del datepicker: idioma y formato (DD/MM/AAAA)
  providers: [
    provideNativeDateAdapter(FORMATOS_FECHA),
    { provide: MAT_DATE_LOCALE, useValue: 'es-MX' }
  ],
  templateUrl: './registro-alumnos.html',
  styleUrl: './registro-alumnos.scss',
})
export class RegistroAlumnos implements OnInit {

  @Input() rol: string = '';
  @Input() datos_user: DatosAlumno = {} as DatosAlumno;

  //Inyectar el servicio Location para poder regresar a la página anterior
  private location = inject(Location);
  //Inyectar el servicio de alumnos para poder registrar y actualizar los datos del alumno
  private alumnosService = inject(AlumnosService);
  //Inyectar el servicio de fechas para convertir la fecha del datepicker y calcular la edad
  private fechaService = inject(FechaService);
  //Inyectar el servicio de notificaciones para mostrar mensajes al usuario
  private notificationService = inject(NotificationService);

  //Declarar las variables para el formulario de registro
  public alumno: any = {};
  public errors: any = {};
  public editar: boolean = false;
  public idUser: number = 0;

  //Variables para el campo de contraseña
  public hide_1: boolean = false;
  public hide_2: boolean = false;
  public inputType_1: string = 'password';
  public inputType_2: string = 'password';

  //Límites del datepicker: no se pueden elegir fechas futuras ni anteriores a 1900
  public fechaMinima: Date = new Date(1900, 0, 1);
  public fechaMaxima: Date = new Date();
  //Año en el que abre el calendario (aprox. 20 años atrás) para no tener que retroceder tanto
  public fechaInicio: Date = new Date(new Date().getFullYear() - 20, 0, 1);

  constructor() { }

  ngOnInit(): void {
    //Se inicializa el objeto alumno con el esquema de datos vacío
    this.alumno = this.alumnosService.esquemaAlumno();
    console.log('Datos del alumno:', this.alumno);
  }

  public regresar(): void {
    this.location.back();
  }

  public showPassword(): void {
    if (this.inputType_1 === 'password') {
      this.inputType_1 = 'text';
      this.hide_1 = true;
    } else {
      this.inputType_1 = 'password';
      this.hide_1 = false;
    }
  }

  public showPwdConfirmar(): void {
    if (this.inputType_2 === 'password') {
      this.inputType_2 = 'text';
      this.hide_2 = true;
    } else {
      this.inputType_2 = 'password';
      this.hide_2 = false;
    }
  }

  //Al elegir una fecha en el datepicker se calcula la edad automáticamente
  public onFechaChange(event: MatDatepickerInputEvent<Date>): void {
    this.alumno.edad = this.fechaService.calcularEdad(event.value);
  }

  public registrar(){
    // Lógica para validar si el formulario del alumno trae datos o no en los campos
    this.errors = {};
    this.errors = this.alumnosService.validarAlumno(this.alumno, this.editar);

    console.log('Errores de validación:', this.errors);

    // Si hay errores de validación, no se procede con el registro o actualización
    if (Object.keys(this.errors).length > 0) {
      return;
    }

    //Datos listos para el backend: la fecha va como 'AAAA-MM-DD' y la matrícula como número
    const datos = {
      ...this.alumno,
      fecha_nacimiento: this.fechaService.aTexto(this.alumno.fecha_nacimiento),
      matricula: Number(this.alumno.matricula),
      edad: this.fechaService.calcularEdad(this.alumno.fecha_nacimiento)
    };
    console.log('Datos listos para enviar:', datos);

  //Lógica para registrar o actualizar los datos del administrador
  this.alumnosService.registrarAlumno(this.alumno).subscribe(
    (response) => {
      //Dentro del response se puede obtener el mensaje de éxito o error del backend, así como los datos del administrador registrado
      console.log('Respuesta del backend:', response);
      this.notificationService.success('Alumno registrado correctamente');
      this.regresar();
    }, (error) => {
      console.error('Error al registrar el alumno:', error);
      this.notificationService.error('Error al registrar el alumno');
    }
  )

  }

  public actualizar(){

  }

  //Solo permite letras (con acentos y ñ) y espacios. Las teclas de control (Backspace, Tab, etc.) no se bloquean.
  public soloLetras(event: KeyboardEvent): void {
    if (event.key.length !== 1) return;

    if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]$/.test(event.key)) {
      event.preventDefault();
    }
  }
}