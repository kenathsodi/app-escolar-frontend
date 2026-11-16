import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthService } from './auth-service';
import { ErrorsService } from './tools/errors-service';
import { ValidatorService } from './tools/validator-service';
import { FechaService } from './tools/fecha-service';
import { DatosAlumno } from '../interfaces/usuarios.interfaces';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

//Datos del formulario de alumno. Se define aquí para no modificar usuarios.interfaces.ts:
//incluye las contraseñas y la fecha como Date, que es lo que entrega el datepicker.
export interface FormularioAlumno {
  id: number;
  matricula: string; // Se captura como texto (con máscara) y se convierte a número al enviarlo
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  confirmar_password: string;
  fecha_nacimiento: Date | string | null; // Al enviarlo se pasa a 'AAAA-MM-DD'
  curp: string;
  rfc: string;
  edad: number | null; // Se calcula a partir de la fecha de nacimiento
  telefono: string;
  ocupacion: string;
}

@Injectable({
  providedIn: 'root',
})
export class AlumnosService {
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

  //Método para definir el esquema de datos del alumno (valores iniciales del formulario)
  public esquemaAlumno(): FormularioAlumno {
    return {
      id: 0,
      matricula: '',
      first_name: '',
      last_name: '',
      email: '',
      password: '',
      confirmar_password: '',
      fecha_nacimiento: null,
      curp: '',
      rfc: '',
      edad: null,
      telefono: '',
      ocupacion: ''
    };
  }

  public validarAlumno(data: FormularioAlumno, editar: boolean){

    // Lógica de validación para los datos del alumno
    const error: any = {};

    //Validaciones
    //El id lo genera el backend, por eso no se valida en el formulario
    if(!this.validatorService.required(data["matricula"])){
      error["matricula"] = this.errorService.required;
    }else if(!this.validatorService.numeric(data["matricula"])){
      error["matricula"] = "El formato es solo números";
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

    if(!this.validatorService.required(data["curp"])){
      error["curp"] = this.errorService.required;
    }else if(!this.validatorService.min(data["curp"], 18)){
      error["curp"] = this.errorService.min(18);
    }else if(!this.validatorService.max(data["curp"], 18)){
      error["curp"] = this.errorService.max(18);
    }

    if(!this.validatorService.required(data["rfc"])){
      error["rfc"] = this.errorService.required;
    }else if(!this.validatorService.min(data["rfc"], 12)){
      error["rfc"] = this.errorService.min(12);
    }else if(!this.validatorService.max(data["rfc"], 13)){
      error["rfc"] = this.errorService.max(13);
    }

    if(!this.validatorService.required(data["edad"])){
      error["edad"] = this.errorService.required;
    }else if(!this.validatorService.numeric(data["edad"])){
      error["edad"] = "El formato es solo números";
    }else if(Number(data["edad"]) < 18){
      error["edad"] = "La edad debe ser mayor o igual a 18";
    }

    if(!this.validatorService.required(data["telefono"])){
      error["telefono"] = this.errorService.required;
    }else if(!this.validatorService.min(data["telefono"], 10)){
      error["telefono"] = this.errorService.min(10);
    }

    if(!this.validatorService.required(data["ocupacion"])){
      error["ocupacion"] = this.errorService.required;
    }

    //Return JSON con los errores encontrados, si no hay errores el JSON estará vacío
    return error;
  }
  // Método para registrar un nuevo administrador en la base de datos
  // Creamos la función con la endpint de la API y el método POST para enviar los datos del administrador al backend
  public registrarAlumno(data: DatosAlumno): Observable <any> {
    // Llamada al endpoint de la API directamente en el return para registrar un nuevo administrador
    return this.http.post<any>(`${environment.url_api}/alumno/`, data, { headers: this.getAuthHeaders() });
  }
}