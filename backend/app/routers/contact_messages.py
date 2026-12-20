from fastapi import APIRouter, Depends, Response, status

from app.dependencies import get_contact_service, get_current_admin
from app.routers.errors import ERROR_RESPONSES
from app.schemas.contact_message import ContactMessageCreate, ContactMessageRead
from app.services.contact_service import ContactService

router = APIRouter(prefix="/api/contact-messages", tags=["Messages de contact"], responses=ERROR_RESPONSES)


@router.post("", response_model=ContactMessageRead, status_code=status.HTTP_201_CREATED, summary="Envoyer un message (formulaire Contact)")
def send_message(data: ContactMessageCreate, service: ContactService = Depends(get_contact_service)):
    return service.send(data)


@router.get("", response_model=list[ContactMessageRead], summary="Lister les messages reçus (les plus récents d'abord)", dependencies=[Depends(get_current_admin)])
def list_messages(service: ContactService = Depends(get_contact_service)):
    return service.list_all()


@router.delete("/{message_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Supprimer un message", dependencies=[Depends(get_current_admin)])
def delete_message(message_id: int, service: ContactService = Depends(get_contact_service)):
    service.delete(message_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
