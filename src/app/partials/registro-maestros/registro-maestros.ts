import { Component, inject, Input, OnInit } from '@angular/core';
import { SHARED_IMPORTS } from '../../shared/shared.imports';
import { Location } from '@angular/common';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { MaestrosService } from '../../services/maestros-service';
import { FechaService, FORMATOS_FECHA } from '../../services/tools/fecha-service';
import { DatosMaestro } from '../../interfaces/usuarios.interfaces';
import { NotificationService } from '../../services/tools/notification-service';

@Component({
  selector: 'app-registro-maestros',
  imports: [
    ...SHARED_IMPORTS,
    MatDatepickerModule,
    MatSelectModule,
    MatCheckboxModule
  ],
  //Adaptador de fechas del datepicker: idioma y formato (DD/MM/AAAA)
  providers: [
    provideNativeDateAdapter(FORMATOS_FECHA),
    { provide: MAT_DATE_LOCALE, useValue: 'es-MX' }
  ],
  templateUrl: './registro-maestros.html',
  styleUrl: './registro-maestros.scss',
})
export class RegistroMaestros implements OnInit {
  @Input() rol: string = '';
  @Input() datos_user: DatosMaestro = {} as DatosMaestro;

  //Inyectar el servicio Location para poder regresar a la página anterior
  private location = inject(Location);
  //Inyectar el servicio de maestros para poder registrar y actualizar los datos del maestro
  private maestrosService = inject(MaestrosService);
  //Inyectar el servicio de fechas para convertir la fecha del datepicker
  private fechaService = inject(FechaService);
  //Inyectar el servicio de notificaciones para mostrar mensajes al usuario
  private notificationService = inject(NotificationService);

  //Declarar las variables para el formulario de registro
  public maestro: any = {};
  public errors: any = {};
  public editar: boolean = false;
  public idUser: number = 0;

  //Variables para el campo de contraseña
  public hide_1: boolean = false;
  public hide_2: boolean = false;
  public inputType_1: string = 'password';
  public inputType_2: string = 'password';

  //Opciones del select y de los checkbox (se definen en el servicio)
  public areas = this.maestrosService.areasInvestigacion;
  public materiasDisponibles= this.maestrosService.materiasDisponibles;

  //Límites del datepicker: no se pueden elegir fechas futuras ni anteriores a 1900
  public fechaMinima: Date = new Date(1900, 0, 1);
  public fechaMaxima: Date = new Date();
  //Año en el que abre el calendario (aprox. 35 años atrás) para no tener que retroceder tanto
  public fechaInicio: Date = new Date(new Date().getFullYear() - 35, 0, 1);

  constructor() { }

  ngOnInit(): void {
    //Se inicializa el objeto maestro con el esquema de datos vacío
    this.maestro = this.maestrosService.esquemaMaestro();
    //Si el esquema no trae la lista de actividades, se inicializa vacía para que los checkbox no fallen
    this.maestro.materias_array ??= [];
    console.log('Datos del maestro:', this.maestro);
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

  //Indica si una actividad está marcada (para el estado del checkbox)
  public materiaSeleccionada(materia: string): boolean {
    return this.maestro?.materias_array?.includes(materia) ?? false;
  }

  //Agrega o quita una actividad del arreglo cuando se marca o desmarca su checkbox
  public cambiarMateria(marcada: boolean, materia: string): void {
    const actuales: string[] = this.maestro.materias_array ?? [];
    const sinEsta = actuales.filter((a: string) => a !== materia);
    this.maestro.materias_array = marcada ? [...sinEsta, materia] : sinEsta;
  }

  public registrar(){
    // Lógica para validar si el formulario del maestro trae datos o no en los campos
    this.errors = {};
    this.errors = this.maestrosService.validarMaestro(this.maestro, this.editar);

    console.log('Errores de validación:', this.errors);

    // Si hay errores de validación, no se procede con el registro o actualización
    if (Object.keys(this.errors).length > 0) {
      return;
    }

    //Validar que las contraseñas coincidan
    if (this.maestro.password !== this.maestro.confirmar_password) {
      this.errors['confirmar_password'] = 'Las contraseñas no coinciden';
      this.notificationService.error('Las contraseñas no coinciden');
      this.maestro.password = '';
      this.maestro.confirmar_password = '';
      return;
    }
    //Lógica para registrar o actualizar los datos del administrador
    this.maestrosService.registrarMaestro(this.maestro).subscribe(
      (response) => {
        //Dentro del response se puede obtener el mensaje de éxito o error del backend, así como los datos del administrador registrado
        console.log('Respuesta del backend:', response);
        this.notificationService.success('Maestro registrado correctamente');
        this.regresar();
      }, (error) => {
        console.error('Error al registrar el maestro:', error);
        this.notificationService.error('Error al registrar el maestro');
      }
    )
    //Datos listos para el backend: la fecha va como 'AAAA-MM-DD' y el ID de trabajador como número
    const datos = {
      ...this.maestro,
      fecha_nacimiento: this.fechaService.aTexto(this.maestro.fecha_nacimiento),
      edad: this.fechaService.calcularEdad(this.maestro.fecha_nacimiento),
      id_trabajador: Number(this.maestro.id_trabajador),
    };
    console.log('Datos listos para enviar:', datos);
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