import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthService } from './auth-service';
import { ErrorsService } from './tools/errors-service';
import { ValidatorService } from './tools/validator-service';
import { FechaService } from './tools/fecha-service';
import { DatosMaestro } from '../interfaces/usuarios.interfaces';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

//Datos del formulario de maestro. Se define aquí para no modificar usuarios.interfaces.ts:
//incluye las contraseñas, la fecha como Date (datepicker) y las actividades (checkbox).
export interface FormularioMaestro {
  id: number;
  id_trabajador: string; // Se captura como texto (con máscara) y se convierte a número al enviarlo
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  confirmar_password: string;
  fecha_nacimiento: Date | string | null; // Al enviarlo se pasa a 'AAAA-MM-DD'
  edad: number | null;
  telefono: string;
  rfc: string;
  cubiculo: string;
  area_investigacion: number | null; // id del área elegida en el select
  materias_array: string[]; // Actividades marcadas con los checkbox
}

@Injectable({
  providedIn: 'root',
})
export class MaestrosService {
  //Inyectar los servicios para validaciones y errores
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private validatorService = inject(ValidatorService);
  private errorService = inject(ErrorsService);
  private fechaService = inject(FechaService);

  // Método para los headers de autenticación que sirven para enviar el token de sesión en las solicitudes HTTP
  private getAuthHeaders(): HttpHeaders {
    const token = this.authService.getSessionToken();
    return token
      ? new HttpHeaders({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` })
      : new HttpHeaders({ 'Content-Type': 'application/json' });
  }

  //Opciones del select "Área de investigación"
  public areasInvestigacion = [
    { id: 1, nombre: 'Estadistica' },
    { id: 2, nombre: 'Programación' },
    { id: 3, nombre: 'Bases de datos' },
    { id: 4, nombre: 'Inteligencia Artificial' },
    { id: 5, nombre: 'Matemáticas' },
  ];

  //Opciones de los checkbox "Actividades que imparte" (se pueden editar o agregar más)
  public materiasDisponibles: string[] = [
    'Desarrollo de Aplicaciones Web',
    'Programación Avanzada',
    'Bases de datos',
    'Bases de datos Avanzadas',
    'Minería de datos',
    'Modelos Estocasticos',
    'Inteligencia Artificial',
    'Probabilidad y Estadistica',
    'Ingeniería de Software',
    'Algebra Lineal',
  ];

  //Método para definir el esquema de datos del maestro (valores iniciales del formulario)
  public esquemaMaestro(): FormularioMaestro {
    return {
      id: 0,
      id_trabajador: '',
      first_name: '',
      last_name: '',
      email: '',
      password: '',
      confirmar_password: '',
      fecha_nacimiento: null,
      edad: null,
      telefono: '',
      rfc: '',
      cubiculo: '',
      area_investigacion: null,
      materias_array: []
    };
  }

  public validarMaestro(data: FormularioMaestro, editar: boolean){

    // Lógica de validación para los datos del maestro
    const error: any = {};

    //Validaciones
    //El id lo genera el backend, por eso no se valida en el formulario
    if(!this.validatorService.required(data["id_trabajador"])){
      error["id_trabajador"] = this.errorService.required;
    }else if(!this.validatorService.numeric(data["id_trabajador"])){
      error["id_trabajador"] = "El formato es solo números";
    }

    if(!this.validatorService.required(data["first_name"])){
      error["first_name"] = this.errorService.required;
    }

    if(!this.validatorService.required(data["last_name"])){
      error["last_name"] = this.errorService.required;
    }

    if(!this.validatorService.required(data["email"])){
      error["email"] = this.errorService.required;
    }else if(!this.validatorService.max(data["email"], 40)){
      error["email"] = this.errorService.max(40);
    }else if (!this.validatorService.email(data['email'])) {
      error['email'] = this.errorService.email;
    }

    //La contraseña solo se pide al registrar, no al editar
    if(!editar){
      if(!this.validatorService.required(data["password"])){
        error["password"] = this.errorService.required;
      }

      if(!this.validatorService.required(data["confirmar_password"])){
        error["confirmar_password"] = this.errorService.required;
      }else if(data["password"] !== data["confirmar_password"]){
        error["confirmar_password"] = "Las contraseñas no coinciden";
      }
    }

    //El datepicker entrega un Date; se pasa a 'AAAA-MM-DD' para poder validarlo
    const fecha = this.fechaService.aTexto(data["fecha_nacimiento"]);
    if(!this.validatorService.required(fecha)){
      error["fecha_nacimiento"] = this.errorService.required;
    }else if(!this.validatorService.date(fecha)){
      error["fecha_nacimiento"] = "El formato de fecha es incorrecto";
    }else if(!this.validatorService.dateBetween(fecha, "1900-01-01", this.fechaService.hoy())){
      error["fecha_nacimiento"] = "Ingrese una fecha entre 1900-01-01 y hoy";
    }

    if(!this.validatorService.required(data["telefono"])){
      error["telefono"] = this.errorService.required;
    }else if(!this.validatorService.min(data["telefono"], 10)){
      error["telefono"] = this.errorService.min(10);
    }

    if(!this.validatorService.required(data["rfc"])){
      error["rfc"] = this.errorService.required;
    }else if(!this.validatorService.min(data["rfc"], 12)){
      error["rfc"] = this.errorService.min(12);
    }else if(!this.validatorService.max(data["rfc"], 13)){
      error["rfc"] = this.errorService.max(13);
    }

    if(!this.validatorService.required(data["cubiculo"])){
      error["cubiculo"] = this.errorService.required;
    }

    if(data["area_investigacion"] === null || data["area_investigacion"] === undefined){
      error["area_investigacion"] = this.errorService.required;
    }

    //Debe seleccionarse al menos una actividad (checkbox)
    if(!data["materias_array"] || data["materias_array"].length === 0){
      error["materias_array"] = "Selecciona al menos una actividad";
    }

    //Return JSON con los errores encontrados, si no hay errores el JSON estará vacío
    return error;
  }
  // Método para registrar un nuevo administrador en la base de datos
  // Creamos la función con la endpint de la API y el método POST para enviar los datos del administrador al backend
  public registrarMaestro(data: DatosMaestro): Observable <any> {
  // Llamada al endpoint de la API directamente en el return para registrar un nuevo administrador
  return this.http.post<any>(`${environment.url_api}/maestros/`, data, { headers: this.getAuthHeaders() });
  }
}