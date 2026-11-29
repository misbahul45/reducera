import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/config/prisma/prisma.service';
import { errorHandler, validation } from '@/common/lib/utils';
import { Query } from '@/common/interfaces';
import { AppError, AppErrorCode } from '@/common/lib/error';
import { ATTACHMENT_VIEW_SELECT } from '../chat-attachments/attachment-rules';
import { linkAttachments } from '../chat-attachments/chat-attachment-links';
import { CreateChatMessageDto, CreateChatMessageDtoType, InternalUpdateChatMessageDto, InternalUpdateChatMessageDtoType, UpdateChatMessageDto, UpdateChatMessageDtoType } from './chat-messages.dto';

@Injectable()
export class ChatMessagesRepo {
    constructor(
        private readonly prisma:PrismaService
    ){}
    async findAll(chatId: string, q?: Query) {
        return errorHandler(async () => {
            const page = Number(q?.page) || 1;
            const limit = Number(q?.limit) || 10;
            const skip = (page - 1) * limit;

            const [data, total] = await Promise.all([
                this.prisma.chatMessage.findMany({
                    where: {
                        chatId,
                    },
                    include: {
                        attachments: { select: ATTACHMENT_VIEW_SELECT, orderBy: { createdAt: 'asc' } },
                    },
                    orderBy: {
                        createdAt: "asc",
                    },
                    skip,
                    take: limit, 
                }),
                this.prisma.chatMessage.count({                     where: {
                        chatId,
                    }
                }),
            ]);

            return {
                data,
                meta: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                },
            };       
        });
    }


    async findOne(id:string){
        return errorHandler(async()=>{
            return await this.prisma.chatMessage.findUnique({
                where:{id}
            })
        })
    }


    async create(values:CreateChatMessageDtoType){
        return errorHandler(async()=>{
            const { attachmentIds = [], ...data } = validation(CreateChatMessageDto, values)
            if (attachmentIds.length > 0 && data.role !== 'USER') {
                throw new AppError('Only a learner message can carry images', 422, AppErrorCode.VALIDATION_ERROR)
            }
            if (attachmentIds.length === 0) return await this.prisma.chatMessage.create({data})

            return await this.prisma.$transaction(async (tx) => {
                const message = await tx.chatMessage.create({data})
                await linkAttachments(tx, data.chatId, message.id, attachmentIds)
                return await tx.chatMessage.findUniqueOrThrow({
                    where: { id: message.id },
                    include: { attachments: { select: ATTACHMENT_VIEW_SELECT, orderBy: { createdAt: 'asc' } } },
                })
            })
        })
    }

    async update(id:string, values:UpdateChatMessageDtoType){
        return errorHandler(async()=>{
            const data=validation(UpdateChatMessageDto, values)
            return await this.prisma.chatMessage.update({
                where:{id},
                data
            })
        })
    }

    async updateReply(id:string, values:InternalUpdateChatMessageDtoType){
        return errorHandler(async()=>{
            const { text, status, stage, citations, actions } = validation(InternalUpdateChatMessageDto, values)
            const json = (value: unknown) => (value === null ? Prisma.JsonNull : (value as Prisma.InputJsonValue))
            const settled = status !== undefined && status !== 'PENDING' && status !== 'PROCESSING'
            const nextStage = settled ? null : stage
            return await this.prisma.chatMessage.update({
                where:{id},
                data:{
                    text,
                    ...(status !== undefined ? { status } : {}),
                    ...(nextStage !== undefined ? { stage: nextStage } : {}),
                    ...(citations !== undefined ? { citations: json(citations) } : {}),
                    ...(actions !== undefined ? { actions: json(actions) } : {}),
                }
            })
        })
    }

    async delete(id:string){
        return errorHandler(async()=>{
            return await this.prisma.chatMessage.delete({
                where:{id}
            })
        })
    }
}
